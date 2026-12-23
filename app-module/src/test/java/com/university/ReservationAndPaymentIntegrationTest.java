package com.university;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.university.common_enums.BookingStatus;
import com.university.common_enums.Role;
import com.university.notification.Notification;
import com.university.notification.NotificationRepository;
import com.university.payment.PaymentRepository;
import com.university.reservation.DocumentRepository;
import com.university.reservation.Reservation;
import com.university.reservation.ReservationRepository;
import com.university.reservation.TouristRepository;
import com.university.tour.Tour;
import com.university.tour.TourRepository;
import com.university.user.User;
import com.university.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@ActiveProfiles("test")
class ReservationAndPaymentIntegrationTest {

    @Autowired
    private WebApplicationContext context;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private TourRepository tourRepository;
    @Autowired
    private ReservationRepository reservationRepository;
    @Autowired
    private TouristRepository touristRepository;
    @Autowired
    private PaymentRepository paymentRepository;
    @Autowired
    private DocumentRepository documentRepository;
    @Autowired
    private NotificationRepository notificationRepository;
    @Autowired
    private PasswordEncoder passwordEncoder;

    private MockMvc mockMvc;
    private final ObjectMapper objectMapper = new ObjectMapper();

    private String clientToken;
    private String employeeToken;
    private Tour tour;

    @BeforeEach
    void setUp() throws Exception {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();

        notificationRepository.deleteAll();
        documentRepository.deleteAll();
        paymentRepository.deleteAll();
        touristRepository.deleteAll();
        reservationRepository.deleteAll();
        tourRepository.deleteAll();
        userRepository.deleteAll();

        userRepository.save(User.builder()
                .email("client@test.com")
                .password(passwordEncoder.encode("Secret123!"))
                .firstName("Client")
                .lastName("One")
                .role(Role.CLIENT)
                .isActive(true)
                .build());

        userRepository.save(User.builder()
                .email("emp@test.com")
                .password(passwordEncoder.encode("Secret123!"))
                .firstName("Emp")
                .lastName("One")
                .role(Role.EMPLOYEE)
                .isActive(true)
                .build());

        tour = tourRepository.save(Tour.builder()
                .title("Georgia Tour")
                .destination("Batumi")
                .price(new BigDecimal("500.00"))
                .startDate(LocalDate.now().plusDays(15))
                .endDate(LocalDate.now().plusDays(22))
                .totalSeats(2)
                .availableSeats(2)
                .visaRequired(false)
                .isActive(true)
                .build());

        clientToken = login("client@test.com", "Secret123!");
        employeeToken = login("emp@test.com", "Secret123!");
    }

    private String login(String email, String password) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email, "password", password))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("token").asText();
    }

    @Test
    void seatAccountingLifecycleAddRemoveCancelReactivate() throws Exception {
        // Create reservation with 1 tourist -> 1 seat left, totalPrice = 500.00
        MvcResult createRes = mockMvc.perform(post("/api/reservations")
                        .header("Authorization", "Bearer " + clientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "tourId", tour.getId(),
                                "totalPrice", 1, // ignored by backend
                                "tourists", List.of(Map.of(
                                        "fullName", "Tourist One",
                                        "passportNumber", "AB1111111",
                                        "birthDate", "1990-01-01"
                                ))
                        ))))
                .andExpect(status().isCreated())
                .andReturn();

        JsonNode resJson = objectMapper.readTree(createRes.getResponse().getContentAsString());
        long resId = resJson.get("id").asLong();
        assertThat(new BigDecimal(resJson.get("totalPrice").asText())).isEqualByComparingTo("500.00");
        assertThat(tourRepository.findById(tour.getId()).orElseThrow().getAvailableSeats()).isEqualTo(1);

        // Add 2nd tourist -> 0 seats left, totalPrice = 1000.00
        MvcResult addRes = mockMvc.perform(post("/api/reservations/" + resId + "/tourists")
                        .header("Authorization", "Bearer " + clientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Tourist Two",
                                "passportNumber", "CD2222222",
                                "birthDate", "1992-02-02"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        long tourist2Id = objectMapper.readTree(addRes.getResponse().getContentAsString()).get("id").asLong();
        assertThat(tourRepository.findById(tour.getId()).orElseThrow().getAvailableSeats()).isEqualTo(0);
        assertThat(reservationRepository.findById(resId).orElseThrow().getTotalPrice()).isEqualByComparingTo("1000.00");

        // Adding 3rd tourist fails with 409 Conflict (no seats)
        mockMvc.perform(post("/api/reservations/" + resId + "/tourists")
                        .header("Authorization", "Bearer " + clientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Tourist Three",
                                "passportNumber", "EF3333333",
                                "birthDate", "1993-03-03"
                        ))))
                .andExpect(status().isConflict());

        // Remove 2nd tourist -> 1 seat left, totalPrice = 500.00
        mockMvc.perform(delete("/api/reservations/" + resId + "/tourists/" + tourist2Id)
                        .header("Authorization", "Bearer " + clientToken))
                .andExpect(status().isNoContent());
        assertThat(tourRepository.findById(tour.getId()).orElseThrow().getAvailableSeats()).isEqualTo(1);
        assertThat(reservationRepository.findById(resId).orElseThrow().getTotalPrice()).isEqualByComparingTo("500.00");

        // Cancel reservation -> 2 seats left
        mockMvc.perform(patch("/api/reservations/" + resId + "/cancel")
                        .header("Authorization", "Bearer " + clientToken))
                .andExpect(status().isOk());
        assertThat(tourRepository.findById(tour.getId()).orElseThrow().getAvailableSeats()).isEqualTo(2);

        // Idempotent second cancel does NOT increase seats beyond totalSeats
        mockMvc.perform(patch("/api/reservations/" + resId + "/cancel")
                        .header("Authorization", "Bearer " + clientToken))
                .andExpect(status().isOk());
        assertThat(tourRepository.findById(tour.getId()).orElseThrow().getAvailableSeats()).isEqualTo(2);

        // Reactivate -> 1 seat left
        mockMvc.perform(patch("/api/reservations/" + resId + "/status?status=CONFIRMED")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk());
        assertThat(tourRepository.findById(tour.getId()).orElseThrow().getAvailableSeats()).isEqualTo(1);
    }

    @Test
    void concurrentBookingOfLastSeatAllowsOnlyOneSuccess() throws Exception {
        // Leave only 1 seat available
        tour.setAvailableSeats(1);
        tourRepository.save(tour);

        ExecutorService pool = Executors.newFixedThreadPool(2);
        List<Callable<Integer>> tasks = new ArrayList<>();
        for (int i = 0; i < 2; i++) {
            final String passport = "ZZ123456" + i;
            tasks.add(() -> mockMvc.perform(post("/api/reservations")
                            .header("Authorization", "Bearer " + clientToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "tourId", tour.getId(),
                                    "tourists", List.of(Map.of(
                                            "fullName", "Concurrent Tourist " + passport,
                                            "passportNumber", passport,
                                            "birthDate", "1994-04-04"
                                    ))
                            ))))
                    .andReturn().getResponse().getStatus());
        }

        List<Future<Integer>> results = pool.invokeAll(tasks);
        pool.shutdown();

        List<Integer> statuses = List.of(results.get(0).get(), results.get(1).get());
        assertThat(statuses).containsExactlyInAnyOrder(201, 409);
        assertThat(tourRepository.findById(tour.getId()).orElseThrow().getAvailableSeats()).isEqualTo(0);
    }

    @Test
    void paymentValidationPartialFullAndOverpayment() throws Exception {
        MvcResult createRes = mockMvc.perform(post("/api/reservations")
                        .header("Authorization", "Bearer " + clientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "tourId", tour.getId(),
                                "tourists", List.of(Map.of(
                                        "fullName", "Payer Tourist",
                                        "passportNumber", "PP1234567",
                                        "birthDate", "1991-01-01"
                                ))
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        long resId = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("id").asLong();

        // Payment is rejected while reservation is PENDING
        mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + employeeToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reservationId", resId, "amount", 100))))
                .andExpect(status().isConflict());

        mockMvc.perform(post("/api/payments/client-pay/" + resId)
                        .header("Authorization", "Bearer " + clientToken))
                .andExpect(status().isConflict());

        // Confirm reservation before payment
        mockMvc.perform(patch("/api/reservations/" + resId + "/status?status=CONFIRMED")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk());

        // Client cannot register staff payment directly -> 403
        mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + clientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reservationId", resId, "amount", 100))))
                .andExpect(status().isForbidden());

        // Zero / negative amount -> 400
        mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + employeeToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reservationId", resId, "amount", 0))))
                .andExpect(status().isBadRequest());

        // Partial payment 200 -> 201, remaining = 300
        mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + employeeToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reservationId", resId, "amount", 200))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.remainingAmount").value(300.00));

        // Overpayment 400 > remaining 300 -> 409
        mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + employeeToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reservationId", resId, "amount", 400))))
                .andExpect(status().isConflict());

        // Final payment 300 -> 201, status becomes PAID
        mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + employeeToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reservationId", resId, "amount", 300))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.remainingAmount").value(0))
                .andExpect(jsonPath("$.reservationStatus").value("PAID"));

        Reservation updated = reservationRepository.findById(resId).orElseThrow();
        assertThat(updated.getStatus()).isEqualTo(BookingStatus.PAID);
    }

    @Test
    void clientTestPaymentGeneratesReceiptAndVerifiesTourTitle() throws Exception {
        MvcResult createRes = mockMvc.perform(post("/api/reservations")
                        .header("Authorization", "Bearer " + clientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "tourId", tour.getId(),
                                "tourists", List.of(Map.of(
                                        "fullName", "Receipt Tourist",
                                        "passportNumber", "RR1234567",
                                        "birthDate", "1991-01-01"
                                ))
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.tourTitle").value("Georgia Tour"))
                .andReturn();
        long resId = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("id").asLong();

        // Confirm reservation before client test payment
        mockMvc.perform(patch("/api/reservations/" + resId + "/status?status=CONFIRMED")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk());

        // Client test payment calculates amount on backend and generates PAYMENT_RECEIPT
        mockMvc.perform(post("/api/payments/client-pay/" + resId)
                        .header("Authorization", "Bearer " + clientToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.amount").value(500.00))
                .andExpect(jsonPath("$.reservationStatus").value("PAID"))
                .andExpect(jsonPath("$.receiptDocumentNumber").isNotEmpty());

        // Duplicate client payment is rejected
        mockMvc.perform(post("/api/payments/client-pay/" + resId)
                        .header("Authorization", "Bearer " + clientToken))
                .andExpect(status().isConflict());

        // Receipt is accessible to both client and employee
        mockMvc.perform(get("/api/reservations/" + resId + "/documents")
                        .header("Authorization", "Bearer " + clientToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].documentType").value("PAYMENT_RECEIPT"))
                .andExpect(jsonPath("$[0].content").value(org.hamcrest.Matchers.containsString("Georgia Tour")));

        mockMvc.perform(get("/api/reservations/" + resId + "/documents")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].documentType").value("PAYMENT_RECEIPT"));
    }

    @Test
    void automaticCompletedTransitionOnlyForConfirmedFullyPaidPastEndDateReservations() throws Exception {
        Tour pastTour = tourRepository.save(Tour.builder()
                .title("Past Turkey Tour")
                .destination("Antalya")
                .price(new BigDecimal("400.00"))
                .startDate(LocalDate.now().minusDays(10))
                .endDate(LocalDate.now().minusDays(2))
                .totalSeats(10)
                .availableSeats(10)
                .visaRequired(false)
                .isActive(true)
                .build());

        Tour endingTodayTour = tourRepository.save(Tour.builder()
                .title("Ending Today Tour")
                .destination("Batumi")
                .price(new BigDecimal("350.00"))
                .startDate(LocalDate.now().minusDays(5))
                .endDate(LocalDate.now())
                .totalSeats(10)
                .availableSeats(10)
                .visaRequired(false)
                .isActive(true)
                .build());

        // 1. Fully paid reservation whose tour ended in the past -> transitions to COMPLETED on read
        long paidPastId = createReservationForTour(pastTour.getId(), "AA1000001");
        confirmAndPay(paidPastId, new BigDecimal("400.00"));
        // Simulate a booking that was PAID before the tour ended
        Reservation paidPastEntity = reservationRepository.findById(paidPastId).orElseThrow();
        paidPastEntity.setStatus(BookingStatus.PAID);
        reservationRepository.save(paidPastEntity);

        mockMvc.perform(get("/api/reservations/" + paidPastId)
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"));
        assertThat(reservationRepository.findById(paidPastId).orElseThrow().getStatus())
                .isEqualTo(BookingStatus.COMPLETED);

        // COMPLETED reservation cannot be cancelled or status-changed
        mockMvc.perform(patch("/api/reservations/" + paidPastId + "/cancel")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isConflict());

        // 2. Partially paid CONFIRMED reservation with past tour -> stays CONFIRMED
        long partialPastId = createReservationForTour(pastTour.getId(), "AA1000002");
        mockMvc.perform(patch("/api/reservations/" + partialPastId + "/status?status=CONFIRMED")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + employeeToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reservationId", partialPastId, "amount", 150))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.registeredByName").isNotEmpty())
                .andExpect(jsonPath("$.registeredByEmail").value("emp@test.com"));
        mockMvc.perform(get("/api/payments")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].registeredByName").isNotEmpty())
                .andExpect(jsonPath("$[0].registeredByEmail").isNotEmpty());

        // 3. Unpaid CONFIRMED reservation with past tour -> stays CONFIRMED
        long unpaidPastId = createReservationForTour(pastTour.getId(), "AA1000003");
        mockMvc.perform(patch("/api/reservations/" + unpaidPastId + "/status?status=CONFIRMED")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk());

        // 4. PENDING reservation with past tour -> stays PENDING
        long pendingPastId = createReservationForTour(pastTour.getId(), "AA1000004");

        // 5. CANCELLED reservation with past tour -> stays CANCELLED
        long cancelledPastId = createReservationForTour(pastTour.getId(), "AA1000005");
        mockMvc.perform(patch("/api/reservations/" + cancelledPastId + "/cancel")
                        .param("reason", "Тестовая отмена")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk());

        // 6. Fully paid reservation whose tour ends TODAY -> stays PAID (endDate has not passed yet)
        long paidTodayId = createReservationForTour(endingTodayTour.getId(), "AA1000006");
        confirmAndPay(paidTodayId, new BigDecimal("350.00"));

        // Fetch all reservations (triggers sync) and verify exact statuses
        mockMvc.perform(get("/api/reservations")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk());

        assertThat(reservationRepository.findById(partialPastId).orElseThrow().getStatus()).isEqualTo(BookingStatus.CONFIRMED);
        assertThat(reservationRepository.findById(unpaidPastId).orElseThrow().getStatus()).isEqualTo(BookingStatus.CONFIRMED);
        assertThat(reservationRepository.findById(pendingPastId).orElseThrow().getStatus()).isEqualTo(BookingStatus.PENDING);
        assertThat(reservationRepository.findById(cancelledPastId).orElseThrow().getStatus()).isEqualTo(BookingStatus.CANCELLED);
        assertThat(reservationRepository.findById(paidTodayId).orElseThrow().getStatus()).isEqualTo(BookingStatus.PAID);

        // Manual transition to COMPLETED without full payment is rejected
        mockMvc.perform(patch("/api/reservations/" + unpaidPastId + "/status?status=COMPLETED")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isConflict());
    }

    private long createReservationForTour(Long tourId, String passport) throws Exception {
        MvcResult createRes = mockMvc.perform(post("/api/reservations")
                        .header("Authorization", "Bearer " + clientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "tourId", tourId,
                                "tourists", List.of(Map.of(
                                        "fullName", "Test Tourist " + passport,
                                        "passportNumber", passport,
                                        "birthDate", "1992-05-15"
                                ))
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(createRes.getResponse().getContentAsString()).get("id").asLong();
    }

    @Test
    void confirmedBookingGeneratesSingleContractBeforePaymentWithoutDuplicatingReceipts() throws Exception {
        User clientUser = userRepository.findAll().stream()
                .filter(u -> u.getRole() == Role.CLIENT)
                .findFirst()
                .orElseThrow();

        // Employee creates booking using selected client's ID and tourists list
        MvcResult createRes = mockMvc.perform(post("/api/reservations")
                        .header("Authorization", "Bearer " + employeeToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "clientId", clientUser.getId(),
                                "tourId", tour.getId(),
                                "changeRequestNotes", "Оформлено сотрудником",
                                "tourists", List.of(Map.of(
                                        "fullName", "Elena Sokolova",
                                        "passportNumber", "MC7654321",
                                        "birthDate", "1993-08-22"
                                ))
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.clientId").value(clientUser.getId()))
                .andExpect(jsonPath("$.totalPrice").value(500.00))
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andReturn();
        long resId = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("id").asLong();

        // Generating contract for PENDING reservation is rejected
        mockMvc.perform(post("/api/reservations/" + resId + "/contract")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isConflict());

        // Confirm reservation -> generate contract before payment
        mockMvc.perform(patch("/api/reservations/" + resId + "/status?status=CONFIRMED")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk());

        MvcResult contractRes1 = mockMvc.perform(post("/api/reservations/" + resId + "/contract")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.documentType").value("SERVICE_CONTRACT"))
                .andExpect(jsonPath("$.documentNumber").value(org.hamcrest.Matchers.startsWith("CTR-" + resId)))
                .andExpect(jsonPath("$.content").value(org.hamcrest.Matchers.allOf(
                        org.hamcrest.Matchers.containsString("Georgia Tour"),
                        org.hamcrest.Matchers.containsString("Elena Sokolova"),
                        org.hamcrest.Matchers.containsString("500.00 BYN")
                )))
                .andReturn();
        long contractDocId = objectMapper.readTree(contractRes1.getResponse().getContentAsString()).get("id").asLong();

        // Repeated contract generation returns the same persisted Document without duplication
        mockMvc.perform(post("/api/reservations/" + resId + "/contract")
                        .header("Authorization", "Bearer " + clientToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(contractDocId));

        // Partial + final payments preserve existing receipts and do not duplicate contract
        mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + employeeToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reservationId", resId, "amount", 200))))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + employeeToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reservationId", resId, "amount", 300))))
                .andExpect(status().isCreated());

        // Expect exactly 3 documents: 1 SERVICE_CONTRACT + 2 individual PAYMENT_RECEIPT records
        mockMvc.perform(get("/api/reservations/" + resId + "/documents")
                        .header("Authorization", "Bearer " + clientToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].documentType").value("SERVICE_CONTRACT"))
                .andExpect(jsonPath("$[1].documentType").value("PAYMENT_RECEIPT"))
                .andExpect(jsonPath("$[2].documentType").value("PAYMENT_RECEIPT"));
    }

    @Test
    void confirmAndRejectSendClientNotificationsAndStaffRejectRequiresReason() throws Exception {
        User clientUser = userRepository.findAll().stream()
                .filter(u -> u.getRole() == Role.CLIENT)
                .findFirst()
                .orElseThrow();

        long confirmedResId = createReservationForTour(tour.getId(), "NT1000001");
        long rejectedResId = createReservationForTour(tour.getId(), "NT1000002");

        // Confirming notifies client via Notification linked to client & reservationId
        mockMvc.perform(patch("/api/reservations/" + confirmedResId + "/status?status=CONFIRMED")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk());

        List<Notification> afterConfirm = notificationRepository.findByUserIdOrderByCreatedAtDesc(clientUser.getId());
        assertThat(afterConfirm).hasSize(1);
        assertThat(afterConfirm.get(0).getReservationId()).isEqualTo(confirmedResId);
        assertThat(afterConfirm.get(0).getClientId()).isEqualTo(clientUser.getId());
        assertThat(afterConfirm.get(0).getMessage()).contains("подтверждена");

        // Staff rejection without reason is blocked with 400 Bad Request
        mockMvc.perform(patch("/api/reservations/" + rejectedResId + "/cancel")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isBadRequest());

        mockMvc.perform(patch("/api/reservations/" + rejectedResId + "/status?status=CANCELLED")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isBadRequest());

        // Staff rejection with explicit reason succeeds and notifies client with reason
        String reason = "Недостаточно документов на визу";
        mockMvc.perform(patch("/api/reservations/" + rejectedResId + "/cancel")
                        .param("reason", reason)
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"));

        List<Notification> clientNotifications = notificationRepository.findByUserIdOrderByCreatedAtDesc(clientUser.getId());
        assertThat(clientNotifications).hasSize(2);
        Notification rejectionNote = clientNotifications.stream()
                .filter(n -> Long.valueOf(rejectedResId).equals(n.getReservationId()))
                .findFirst()
                .orElseThrow();
        assertThat(rejectionNote.getMessage()).contains("отклонена").contains(reason);
        assertThat(rejectionNote.getClientId()).isEqualTo(clientUser.getId());
    }

    @Test
    void paymentMethodPersistsInDtoAndReceiptAndAllPaymentsIncludeBalances() throws Exception {
        long resId = createReservationForTour(tour.getId(), "PM1000001");
        mockMvc.perform(patch("/api/reservations/" + resId + "/status?status=CONFIRMED")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + employeeToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "reservationId", resId,
                                "amount", 200,
                                "paymentMethod", "CARD"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.paymentMethod").value("CARD"))
                .andExpect(jsonPath("$.paidAmount").value(200.00))
                .andExpect(jsonPath("$.remainingAmount").value(300.00));

        mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + employeeToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "reservationId", resId,
                                "amount", 300,
                                "paymentMethod", "ERIP"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.paymentMethod").value("ERIP"))
                .andExpect(jsonPath("$.paidAmount").value(500.00))
                .andExpect(jsonPath("$.remainingAmount").value(0))
                .andExpect(jsonPath("$.reservationStatus").value("PAID"));

        mockMvc.perform(get("/api/payments")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].paymentMethod").isNotEmpty())
                .andExpect(jsonPath("$[0].paidAmount").value(500.00))
                .andExpect(jsonPath("$[0].remainingAmount").value(0));

        mockMvc.perform(get("/api/reservations/" + resId + "/documents")
                        .header("Authorization", "Bearer " + clientToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].content").value(org.hamcrest.Matchers.containsString("Банковская карта")))
                .andExpect(jsonPath("$[1].content").value(org.hamcrest.Matchers.containsString("ЕРИП")));
    }

    private void confirmAndPay(long resId, BigDecimal amount) throws Exception {
        mockMvc.perform(patch("/api/reservations/" + resId + "/status?status=CONFIRMED")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + employeeToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reservationId", resId, "amount", amount))))
                .andExpect(status().isCreated());
    }
}
