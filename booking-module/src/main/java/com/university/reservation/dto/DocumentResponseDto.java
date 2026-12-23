package com.university.reservation.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DocumentResponseDto {
    private Long id;
    private Long reservationId;
    private String documentType;
    private String documentNumber;
    private String filePath;
    private String content;
    private LocalDateTime createdAt;
}
