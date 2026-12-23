package com.university.user;

/**
 * Dependency-inversion hook so user-module can verify booking/payment references before hard-deleting a user.
 */
public interface UserUsageHandler {
    void assertUserCanBeDeleted(Long userId);
}
