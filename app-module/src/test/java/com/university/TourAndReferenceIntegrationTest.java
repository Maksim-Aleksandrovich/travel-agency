package com.university;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.university.common_enums.Role;
import com.university.hotel.Hotel;
import com.university.hotel.HotelRepository;
import com.university.notification.NotificationRepository;
import com.university.payment.PaymentRepository;
import com.university.reference.MealType;
import com.university.reference.MealTypeRepository;
import com.university.reservation.DocumentRepository;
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
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@ActiveProfiles("test")
class TourAndReferenceIntegrationTest {

    @Autowired
    private WebApplicationContext context;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private TourRepository tourRepository;
    @Autowired
    private HotelRepository hotelRepository;
    @Autowired
    private MealTypeRepository mealTypeRepository;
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

    private String adminToken;
    private Hotel hotel1;
    private Hotel hotel2;
    private MealType meal1;
    private MealType meal2;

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
        hotelRepository.deleteAll();
        mealTypeRepository.deleteAll();
        userRepository.deleteAll();

        userRepository.save(User.builder()
                .email("admin@test.com")
                .password(passwordEncoder.encode("Secret123!"))
                .firstName("Admin")
                .lastName("User")
                .role(Role.ADMIN)
                .isActive(true)
                .build());

        hotel1 = hotelRepository.save(Hotel.builder().name("Hotel A").stars(4).city("Rome").country("Italy").build());
        hotel2 = hotelRepository.save(Hotel.builder().name("Hotel B").stars(5).city("Rome").country("Italy").build());
        meal1 = mealTypeRepository.save(MealType.builder().code("BB").name("Breakfast").build());
        meal2 = mealTypeRepository.save(MealType.builder().code("AI").name("All Inclusive").build());

        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", "admin@test.com", "password", "Secret123!"))))
                .andExpect(status().isOk())
                .andReturn();
        adminToken = objectMapper.readTree(res.getResponse().getContentAsString()).get("token").asText();
    }

    @Test
    void tourValidationRejectsInvalidDatesNegativePriceAndMissingHotel() throws Exception {
        // Invalid dates (endDate <= startDate)
        mockMvc.perform(post("/api/tours")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Bad Dates",
                                "destination", "Italy",
                                "price", 500,
                                "startDate", LocalDate.now().plusDays(10).toString(),
                                "endDate", LocalDate.now().plusDays(5).toString(),
                                "totalSeats", 10,
                                "visaRequired", false
                        ))))
                .andExpect(status().isBadRequest());

        // Negative price
        mockMvc.perform(post("/api/tours")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Bad Price",
                                "destination", "Italy",
                                "price", -10,
                                "startDate", LocalDate.now().plusDays(5).toString(),
                                "endDate", LocalDate.now().plusDays(10).toString(),
                                "totalSeats", 10,
                                "visaRequired", false
                        ))))
                .andExpect(status().isBadRequest());

        // Nonexistent hotelId
        mockMvc.perform(post("/api/tours")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "No Hotel",
                                "destination", "Italy",
                                "hotelId", 999999,
                                "price", 500,
                                "startDate", LocalDate.now().plusDays(5).toString(),
                                "endDate", LocalDate.now().plusDays(10).toString(),
                                "totalSeats", 10,
                                "visaRequired", false
                        ))))
                .andExpect(status().isNotFound());
    }

    @Test
    void deletingReferencedHotelOrMealRequiresReplacement() throws Exception {
        Tour tour = tourRepository.save(Tour.builder()
                .title("Italy Classic")
                .destination("Rome")
                .hotel(hotel1)
                .mealType(meal1)
                .price(new BigDecimal("800.00"))
                .startDate(LocalDate.now().plusDays(5))
                .endDate(LocalDate.now().plusDays(12))
                .totalSeats(10)
                .availableSeats(10)
                .visaRequired(true)
                .isActive(true)
                .build());

        // Delete hotel without replacement -> 409 Conflict
        mockMvc.perform(delete("/api/hotels/" + hotel1.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isConflict());

        // Delete hotel with replacement -> 204 and tour reassigned
        mockMvc.perform(delete("/api/hotels/" + hotel1.getId() + "?newHotelId=" + hotel2.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNoContent());

        assertThat(tourRepository.findById(tour.getId()).orElseThrow().getHotel().getId()).isEqualTo(hotel2.getId());

        // Delete meal type without replacement -> 409 Conflict
        mockMvc.perform(delete("/api/references/meals/" + meal1.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isConflict());

        // Delete meal type with replacement -> 204 and tour reassigned
        mockMvc.perform(delete("/api/references/meals/" + meal1.getId() + "?newMealTypeId=" + meal2.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNoContent());

        assertThat(tourRepository.findById(tour.getId()).orElseThrow().getMealType().getId()).isEqualTo(meal2.getId());

        // Hard-deleting unused tour removes it from DB
        mockMvc.perform(delete("/api/tours/" + tour.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNoContent());
        assertThat(tourRepository.findById(tour.getId())).isEmpty();
    }
}
