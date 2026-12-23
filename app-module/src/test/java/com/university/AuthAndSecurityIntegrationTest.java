package com.university;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.university.common_enums.Role;
import com.university.hotel.Hotel;
import com.university.hotel.HotelRepository;
import com.university.notification.NotificationRepository;
import com.university.payment.PaymentRepository;
import com.university.reservation.ReservationRepository;
import com.university.reservation.TouristRepository;
import com.university.tour.Tour;
import com.university.tour.TourRepository;
import com.university.user.User;
import com.university.user.UserRepository;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.Date;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@ActiveProfiles("test")
class AuthAndSecurityIntegrationTest {

    @Autowired
    private WebApplicationContext context;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private TourRepository tourRepository;
    @Autowired
    private HotelRepository hotelRepository;
    @Autowired
    private ReservationRepository reservationRepository;
    @Autowired
    private TouristRepository touristRepository;
    @Autowired
    private PaymentRepository paymentRepository;
    @Autowired
    private NotificationRepository notificationRepository;
    @Autowired
    private PasswordEncoder passwordEncoder;

    @Value("${jwt.secret}")
    private String jwtSecret;

    private MockMvc mockMvc;
    private final ObjectMapper objectMapper = new ObjectMapper();

    private User client1;
    private User client2;
    private User employee;
    private User admin;
    private Tour sampleTour;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();

        notificationRepository.deleteAll();
        paymentRepository.deleteAll();
        touristRepository.deleteAll();
        reservationRepository.deleteAll();
        tourRepository.deleteAll();
        hotelRepository.deleteAll();
        userRepository.deleteAll();

        client1 = userRepository.save(User.builder()
                .email("client1@test.com")
                .password(passwordEncoder.encode("Secret123!"))
                .firstName("Ivan")
                .lastName("Petrov")
                .role(Role.CLIENT)
                .isActive(true)
                .build());

        client2 = userRepository.save(User.builder()
                .email("client2@test.com")
                .password(passwordEncoder.encode("Secret123!"))
                .firstName("Anna")
                .lastName("Sidorova")
                .role(Role.CLIENT)
                .isActive(true)
                .build());

        employee = userRepository.save(User.builder()
                .email("emp@test.com")
                .password(passwordEncoder.encode("Secret123!"))
                .firstName("Olga")
                .lastName("Manager")
                .role(Role.EMPLOYEE)
                .isActive(true)
                .build());

        admin = userRepository.save(User.builder()
                .email("admin@test.com")
                .password(passwordEncoder.encode("Secret123!"))
                .firstName("Root")
                .lastName("Admin")
                .role(Role.ADMIN)
                .isActive(true)
                .build());

        Hotel hotel = hotelRepository.save(Hotel.builder()
                .name("Grand Hotel")
                .stars(5)
                .city("Antalya")
                .country("Turkey")
                .build());

        sampleTour = tourRepository.save(Tour.builder()
                .title("Turkey Sun")
                .destination("Antalya")
                .hotel(hotel)
                .price(new BigDecimal("1000.00"))
                .startDate(LocalDate.now().plusDays(10))
                .endDate(LocalDate.now().plusDays(17))
                .totalSeats(10)
                .availableSeats(10)
                .visaRequired(false)
                .isActive(true)
                .build());
    }

    private String loginAndGetToken(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email, "password", password))))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.get("token").asText();
    }

    @Test
    void registerSuccessAndDuplicateEmailConflict() throws Exception {
        Map<String, String> payload = Map.of(
                "email", "newuser@test.com",
                "password", "StrongPass1!",
                "firstName", "Pavel",
                "lastName", "Kuznetsov",
                "phone", "+375291112233"
        );

        MvcResult res = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(payload)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value("newuser@test.com"))
                .andExpect(jsonPath("$.role").value("CLIENT"))
                .andExpect(jsonPath("$.password").doesNotExist())
                .andReturn();

        User saved = userRepository.findByEmailIgnoreCase("newuser@test.com").orElseThrow();
        assertThat(passwordEncoder.matches("StrongPass1!", saved.getPassword())).isTrue();

        // Duplicate email
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(payload)))
                .andExpect(status().isConflict());
    }

    @Test
    void loginFailsOnWrongPassword() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "client1@test.com",
                                "password", "WrongPassword!"
                        ))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void protectedEndpointsRejectMissingInvalidAndExpiredJwt() throws Exception {
        // Missing token
        mockMvc.perform(get("/api/reservations"))
                .andExpect(status().isUnauthorized());

        // Malformed token
        mockMvc.perform(get("/api/reservations")
                        .header("Authorization", "Bearer not-a-valid-jwt"))
                .andExpect(status().isUnauthorized());

        // Expired token
        String expiredToken = Jwts.builder()
                .subject(client1.getEmail())
                .claim("userId", client1.getId())
                .claim("role", "CLIENT")
                .issuedAt(new Date(System.currentTimeMillis() - 7200_000))
                .expiration(new Date(System.currentTimeMillis() - 3600_000))
                .signWith(Keys.hmacShaKeyFor(jwtSecret.getBytes(StandardCharsets.UTF_8)))
                .compact();

        mockMvc.perform(get("/api/users/me")
                        .header("Authorization", "Bearer " + expiredToken))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void rbacAndIdorRestrictionsAreEnforced() throws Exception {
        String client1Token = loginAndGetToken("client1@test.com", "Secret123!");
        String client2Token = loginAndGetToken("client2@test.com", "Secret123!");
        String empToken = loginAndGetToken("emp@test.com", "Secret123!");
        String adminToken = loginAndGetToken("admin@test.com", "Secret123!");

        // Client1 creates reservation (even if trying to spoof clientId = client2.id, backend forces client1)
        MvcResult createRes = mockMvc.perform(post("/api/reservations")
                        .header("Authorization", "Bearer " + client1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "clientId", client2.getId(),
                                "tourId", sampleTour.getId(),
                                "tourists", java.util.List.of(Map.of(
                                        "fullName", "Ivan Petrov",
                                        "passportNumber", "AB1234567",
                                        "birthDate", "1995-05-10"
                                ))
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        long reservationId = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("id").asLong();

        // Client2 cannot read Client1's reservation or tourists (IDOR)
        mockMvc.perform(get("/api/reservations/" + reservationId)
                        .header("Authorization", "Bearer " + client2Token))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/reservations/" + reservationId + "/tourists")
                        .header("Authorization", "Bearer " + client2Token))
                .andExpect(status().isForbidden());

        // Client cannot promote self to ADMIN
        mockMvc.perform(put("/api/users/me")
                        .header("Authorization", "Bearer " + client1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("role", "ADMIN"))))
                .andExpect(status().isForbidden());

        // Employee cannot delete users or create ADMIN
        mockMvc.perform(delete("/api/users/" + client2.getId())
                        .header("Authorization", "Bearer " + empToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/users")
                        .header("Authorization", "Bearer " + empToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "rogue@test.com",
                                "firstName", "Rogue",
                                "lastName", "Admin",
                                "role", "ADMIN"
                        ))))
                .andExpect(status().isForbidden());

        // Admin can hard-delete non-last unused user
        mockMvc.perform(delete("/api/users/" + client2.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNoContent());
        assertThat(userRepository.findById(client2.getId())).isEmpty();

        // Admin cannot hard-delete user with existing reservations (409 Conflict)
        mockMvc.perform(delete("/api/users/" + client1.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isConflict());
    }

    @Test
    void clientCanUpdateEmailAndReceiveValidRefreshedTokenWithValidationChecks() throws Exception {
        String client1Token = loginAndGetToken("client1@test.com", "Secret123!");

        // Invalid email format -> 400 Bad Request
        mockMvc.perform(put("/api/users/me")
                        .header("Authorization", "Bearer " + client1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "firstName", "Ivan",
                                "lastName", "Petrov",
                                "email", "not-an-email"
                        ))))
                .andExpect(status().isBadRequest());

        // Duplicate email -> 409 Conflict
        mockMvc.perform(put("/api/users/me")
                        .header("Authorization", "Bearer " + client1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "firstName", "Ivan",
                                "lastName", "Petrov",
                                "email", "client2@test.com"
                        ))))
                .andExpect(status().isConflict());

        // Valid email update -> 200 OK with normalized email and refreshed JWT token
        MvcResult updateRes = mockMvc.perform(put("/api/users/me")
                        .header("Authorization", "Bearer " + client1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "firstName", "Ivan",
                                "lastName", "Petrov",
                                "email", "Ivan.Updated@Test.Com",
                                "phone", "+375291234567"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("ivan.updated@test.com"))
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andReturn();

        String newToken = objectMapper.readTree(updateRes.getResponse().getContentAsString()).get("token").asText();

        // Refreshed token works immediately for authenticated calls
        mockMvc.perform(get("/api/users/me")
                        .header("Authorization", "Bearer " + newToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("ivan.updated@test.com"));

        // Can log in with the new email
        loginAndGetToken("ivan.updated@test.com", "Secret123!");
    }

    @Test
    void managerInitiatedNotificationConversationAllowsClientRepliesAndEnforcesAccess() throws Exception {
        String client1Token = loginAndGetToken("client1@test.com", "Secret123!");
        String client2Token = loginAndGetToken("client2@test.com", "Secret123!");
        String empToken = loginAndGetToken("emp@test.com", "Secret123!");

        // Client cannot initiate unprompted notification message before manager writes first
        mockMvc.perform(post("/api/notifications")
                        .header("Authorization", "Bearer " + client1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "userId", employee.getId(),
                                "message", "Unprompted hello"
                        ))))
                .andExpect(status().isForbidden());

        // Manager sends initial notification message linked to tour context
        mockMvc.perform(post("/api/notifications")
                        .header("Authorization", "Bearer " + empToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "userId", client1.getId(),
                                "tourId", sampleTour.getId(),
                                "message", "Здравствуйте! Уточните, пожалуйста, состав туристов."
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.clientId").value(client1.getId()))
                .andExpect(jsonPath("$.tourId").value(sampleTour.getId()))
                .andExpect(jsonPath("$.senderRole").value("EMPLOYEE"));

        // Client2 cannot view Client1's conversation
        mockMvc.perform(get("/api/notifications/conversation/" + client1.getId())
                        .header("Authorization", "Bearer " + client2Token))
                .andExpect(status().isForbidden());

        // Client1 sees manager message and can now reply through notifications
        mockMvc.perform(get("/api/notifications/me")
                        .header("Authorization", "Bearer " + client1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].senderId").value(employee.getId()))
                .andExpect(jsonPath("$[0].tourId").value(sampleTour.getId()));

        mockMvc.perform(post("/api/notifications")
                        .header("Authorization", "Bearer " + client1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "message", "Добрый день! Поедут 2 взрослых."
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.userId").value(employee.getId()))
                .andExpect(jsonPath("$.clientId").value(client1.getId()))
                .andExpect(jsonPath("$.tourId").value(sampleTour.getId()))
                .andExpect(jsonPath("$.senderRole").value("CLIENT"));

        // Manager receives the reply in /me and /user/{id}/unread, marks read, and sees unread count drop to 0
        MvcResult empMeRes = mockMvc.perform(get("/api/notifications/me")
                        .header("Authorization", "Bearer " + empToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].message").value("Добрый день! Поедут 2 взрослых."))
                .andReturn();
        long empNotifId = objectMapper.readTree(empMeRes.getResponse().getContentAsString()).get(0).get("id").asLong();

        mockMvc.perform(get("/api/notifications/user/" + employee.getId() + "/unread")
                        .header("Authorization", "Bearer " + empToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));

        mockMvc.perform(patch("/api/notifications/" + empNotifId + "/read")
                        .header("Authorization", "Bearer " + empToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isRead").value(true));

        mockMvc.perform(get("/api/notifications/user/" + employee.getId() + "/unread")
                        .header("Authorization", "Bearer " + empToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        mockMvc.perform(get("/api/notifications/me")
                        .header("Authorization", "Bearer " + empToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].isRead").value(true));

        mockMvc.perform(get("/api/notifications/conversation/" + client1.getId())
                        .header("Authorization", "Bearer " + empToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));

        // Client1 cannot message Client2 even after having an active manager thread (CLIENT <-> CLIENT forbidden)
        mockMvc.perform(post("/api/notifications")
                        .header("Authorization", "Bearer " + client1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "userId", client2.getId(),
                                "message", "Client to client attempt"
                        ))))
                .andExpect(status().isForbidden());

        // Admin can see and participate in Client1's conversation
        String adminToken = loginAndGetToken("admin@test.com", "Secret123!");
        mockMvc.perform(get("/api/notifications/conversation/" + client1.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));

        mockMvc.perform(post("/api/notifications")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "userId", client1.getId(),
                                "message", "Администратор подключился к вопросу."
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.senderRole").value("ADMIN"));

        // Employee <-> Admin peer messaging works; Client is forbidden from peer staff conversations
        mockMvc.perform(post("/api/notifications")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "userId", employee.getId(),
                                "message", "Проверьте заявку клиента."
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.clientId").doesNotExist());

        mockMvc.perform(get("/api/notifications/peer/" + admin.getId())
                        .header("Authorization", "Bearer " + empToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));

        mockMvc.perform(get("/api/notifications/peer/" + employee.getId())
                        .header("Authorization", "Bearer " + client1Token))
                .andExpect(status().isForbidden());

        // Employee can activate/deactivate tours while Client cannot
        mockMvc.perform(patch("/api/tours/" + sampleTour.getId() + "/active")
                        .param("isActive", "false")
                        .header("Authorization", "Bearer " + client1Token))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/tours/" + sampleTour.getId() + "/active")
                        .param("isActive", "false")
                        .header("Authorization", "Bearer " + empToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isActive").value(false));

        mockMvc.perform(patch("/api/tours/" + sampleTour.getId() + "/active")
                        .param("isActive", "true")
                        .header("Authorization", "Bearer " + empToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isActive").value(true));
    }
}
