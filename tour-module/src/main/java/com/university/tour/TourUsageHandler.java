package com.university.tour;

/**
 * Dependency-inversion hook so tour-module can verify booking references before hard-deleting a tour.
 */
public interface TourUsageHandler {
    void assertTourCanBeDeleted(Long tourId);
}
