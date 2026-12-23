package com.university.reference;

public interface ReferenceUsageHandler {
    void beforeDeleteMealType(Long mealTypeId, Long replacementMealTypeId);
    void beforeDeleteTransportType(Long transportTypeId, Long replacementTransportTypeId);
}
