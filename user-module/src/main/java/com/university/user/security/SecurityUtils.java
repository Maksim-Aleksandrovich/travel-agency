package com.university.user.security;

import com.university.common_enums.Role;
import com.university.user.User;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

public final class SecurityUtils {

    private SecurityUtils() {
    }

    public static User getCurrentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || !(auth.getPrincipal() instanceof User user)) {
            throw new AccessDeniedException("Пользователь не аутентифицирован");
        }
        return user;
    }

    public static Long getCurrentUserId() {
        return getCurrentUser().getId();
    }

    public static boolean hasRole(Role role) {
        return getCurrentUser().getRole() == role;
    }

    public static boolean isStaff() {
        Role role = getCurrentUser().getRole();
        return role == Role.EMPLOYEE || role == Role.ADMIN;
    }
}
