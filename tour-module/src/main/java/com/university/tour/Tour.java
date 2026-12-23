package com.university.tour;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.university.hotel.Hotel;
import com.university.reference.MealType;
import com.university.reference.TransportType;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import org.hibernate.annotations.BatchSize;

@Entity
@Table(name = "tours", indexes = {
        @Index(name = "idx_tours_active", columnList = "is_active"),
        @Index(name = "idx_tours_hotel", columnList = "hotel_id"),
        @Index(name = "idx_tours_meal", columnList = "meal_type_id"),
        @Index(name = "idx_tours_transport", columnList = "transport_type_id"),
        @Index(name = "idx_tours_dates", columnList = "start_date, end_date")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
public class Tour {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private Long id;

    @Column(nullable = false)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false)
    private String destination;

    @JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "hotel_id")
    private Hotel hotel;

    @JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "meal_type_id")
    private MealType mealType;

    @JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "transport_type_id")
    private TransportType transportType;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal price;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date", nullable = false)
    private LocalDate endDate;

    @Builder.Default
    @Column(name = "total_seats", nullable = false)
    private Integer totalSeats = 15;

    @Builder.Default
    @Column(name = "available_seats", nullable = false)
    private Integer availableSeats = 15;

    @Column(name = "visa_required", nullable = false)
    private Boolean visaRequired;

    @Builder.Default
    @Column(name = "is_active", nullable = false)
    private Boolean isActive = true;

    // Поле для хранения списка фотографий (поддержка Base64 / путей)
    @BatchSize(size = 25)
    @ElementCollection
    @CollectionTable(name = "tour_photos", joinColumns = @JoinColumn(name = "tour_id"))
    @Column(name = "photo_url", columnDefinition = "TEXT")
    @Builder.Default
    private List<String> photos = new ArrayList<>();
}