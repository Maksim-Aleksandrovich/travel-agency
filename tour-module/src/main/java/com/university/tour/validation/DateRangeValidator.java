package com.university.tour.validation;

import com.university.tour.dto.TourRequestDto;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

public class DateRangeValidator implements ConstraintValidator<ValidDateRange, TourRequestDto> {

    @Override
    public boolean isValid(TourRequestDto dto, ConstraintValidatorContext context) {
        if (dto == null || dto.getStartDate() == null || dto.getEndDate() == null) {
            return true;
        }
        return dto.getEndDate().isAfter(dto.getStartDate());
    }
}
