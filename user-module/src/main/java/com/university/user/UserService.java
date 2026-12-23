package com.university.user;

import com.university.common_enums.Role;
import com.university.user.dto.AuthResponseDto;
import com.university.user.dto.LoginRequestDto;
import com.university.user.dto.RegisterRequestDto;
import com.university.user.dto.UserCreateDto;
import com.university.user.dto.UserResponseDto;
import com.university.user.dto.UserUpdateDto;
import com.university.user.security.JwtService;
import com.university.user.security.SecurityUtils;
import jakarta.persistence.EntityNotFoundException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.util.List;
import java.util.Optional;

@Service
public class UserService {

    private static final Logger log = LoggerFactory.getLogger(UserService.class);
    private static final String PASSWORD_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%";
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private UserUsageHandler userUsageHandler;

    public UserService(UserRepository userRepository,
                       PasswordEncoder passwordEncoder,
                       JwtService jwtService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Autowired(required = false)
    public void setUserUsageHandler(UserUsageHandler userUsageHandler) {
        this.userUsageHandler = userUsageHandler;
    }

    @Transactional(readOnly = true)
    public List<UserResponseDto> getAllUsers() {
        return userRepository.findAll().stream()
                .map(this::toResponseDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<UserResponseDto> getActiveClients() {
        return userRepository.findByRoleAndIsActiveTrue(Role.CLIENT).stream()
                .map(this::toResponseDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public User getUserById(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("User not found with id: " + id));
    }

    @Transactional(readOnly = true)
    public UserResponseDto getUserDtoById(Long id) {
        User target = getUserById(id);
        User current = SecurityUtils.getCurrentUser();
        if (current.getRole() == Role.CLIENT && !current.getId().equals(target.getId())) {
            throw new AccessDeniedException("Нет доступа к профилю другого пользователя");
        }
        return toResponseDto(target);
    }

    @Transactional(readOnly = true)
    public Optional<User> findByEmail(String email) {
        if (email == null) return Optional.empty();
        return userRepository.findByEmailIgnoreCase(email.trim().toLowerCase());
    }

    @Transactional
    public UserResponseDto register(RegisterRequestDto dto) {
        String normalizedEmail = dto.getEmail().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new IllegalStateException("Пользователь с таким email уже существует");
        }

        User user = User.builder()
                .email(normalizedEmail)
                .password(passwordEncoder.encode(dto.getPassword()))
                .firstName(dto.getFirstName().trim())
                .lastName(dto.getLastName().trim())
                .phone(dto.getPhone() != null ? dto.getPhone().trim() : null)
                .role(Role.CLIENT)
                .isActive(true)
                .build();

        User saved = userRepository.save(user);
        log.info("New client registered: userId={}", saved.getId());
        return toResponseDto(saved);
    }

    @Transactional(readOnly = true)
    public AuthResponseDto login(LoginRequestDto dto) {
        String normalizedEmail = dto.getEmail().trim().toLowerCase();
        User user = userRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new BadCredentialsException("Неверный email или пароль"));

        if (!Boolean.TRUE.equals(user.getIsActive())) {
            log.warn("Login attempt for deactivated user: userId={}", user.getId());
            throw new BadCredentialsException("Неверный email или пароль");
        }

        if (!passwordEncoder.matches(dto.getPassword(), user.getPassword())) {
            log.warn("Invalid password attempt for userId={}", user.getId());
            throw new BadCredentialsException("Неверный email или пароль");
        }

        String token = jwtService.generateToken(user);
        log.info("User authenticated: userId={}, role={}", user.getId(), user.getRole());

        return AuthResponseDto.builder()
                .token(token)
                .role(user.getRole().name())
                .id(user.getId())
                .email(user.getEmail())
                .firstName(user.getFirstName() != null ? user.getFirstName() : "")
                .lastName(user.getLastName() != null ? user.getLastName() : "")
                .phone(user.getPhone() != null ? user.getPhone() : "")
                .message("Успешный вход!")
                .build();
    }

    @Transactional
    public UserResponseDto createUserByStaff(UserCreateDto dto) {
        User currentUser = SecurityUtils.getCurrentUser();
        Role requestedRole = dto.getRole() != null ? dto.getRole() : Role.CLIENT;

        if (currentUser.getRole() == Role.EMPLOYEE && requestedRole != Role.CLIENT) {
            throw new AccessDeniedException("Сотрудник может создавать только клиентов");
        }
        if (currentUser.getRole() == Role.CLIENT) {
            throw new AccessDeniedException("Недостаточно прав для создания пользователя");
        }

        String normalizedEmail = dto.getEmail().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new IllegalStateException("Пользователь с таким email уже существует");
        }

        String rawPassword = (dto.getPassword() != null && !dto.getPassword().isBlank())
                ? dto.getPassword()
                : generateSecurePassword();

        User user = User.builder()
                .email(normalizedEmail)
                .password(passwordEncoder.encode(rawPassword))
                .firstName(dto.getFirstName().trim())
                .lastName(dto.getLastName().trim())
                .phone(dto.getPhone() != null ? dto.getPhone().trim() : null)
                .role(requestedRole)
                .isActive(true)
                .build();

        User saved = userRepository.save(user);
        log.info("User created by staff: newUserId={}, role={}, createdBy={}",
                saved.getId(), saved.getRole(), currentUser.getId());
        return toResponseDto(saved);
    }

    @Transactional
    public UserResponseDto updateUser(Long id, UserUpdateDto dto) {
        User currentUser = SecurityUtils.getCurrentUser();
        User existingUser = getUserById(id);

        boolean isSelf = currentUser.getId().equals(existingUser.getId());

        if (currentUser.getRole() == Role.CLIENT && !isSelf) {
            throw new AccessDeniedException("Клиент может редактировать только свой профиль");
        }
        if (currentUser.getRole() == Role.EMPLOYEE && !isSelf && existingUser.getRole() != Role.CLIENT) {
            throw new AccessDeniedException("Сотрудник может редактировать только клиентов или собственный профиль");
        }

        if (dto.getFirstName() != null && !dto.getFirstName().isBlank()) {
            existingUser.setFirstName(dto.getFirstName().trim());
        }
        if (dto.getLastName() != null && !dto.getLastName().isBlank()) {
            existingUser.setLastName(dto.getLastName().trim());
        }
        if (dto.getPhone() != null) {
            existingUser.setPhone(dto.getPhone().trim());
        }
        if (dto.getEmail() != null) {
            if (dto.getEmail().isBlank()) {
                throw new IllegalArgumentException("Email не может быть пустым");
            }
            String normalizedEmail = dto.getEmail().trim().toLowerCase();
            if (!normalizedEmail.equalsIgnoreCase(existingUser.getEmail())
                    && userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
                throw new IllegalStateException("Пользователь с таким email уже существует");
            }
            existingUser.setEmail(normalizedEmail);
        }

        if (dto.getRole() != null && dto.getRole() != existingUser.getRole()) {
            if (currentUser.getRole() != Role.ADMIN) {
                throw new AccessDeniedException("Только администратор может изменять роль пользователя");
            }
            if (existingUser.getRole() == Role.ADMIN && Boolean.TRUE.equals(existingUser.getIsActive())) {
                long activeAdmins = userRepository.countByRoleAndIsActiveTrue(Role.ADMIN);
                if (activeAdmins <= 1) {
                    throw new IllegalStateException("Нельзя понизить роль единственного активного администратора");
                }
            }
            existingUser.setRole(dto.getRole());
        }

        if (dto.getIsActive() != null && !dto.getIsActive().equals(existingUser.getIsActive())) {
            if (currentUser.getRole() != Role.ADMIN) {
                throw new AccessDeniedException("Только администратор может изменять статус активности пользователя");
            }
            if (Boolean.FALSE.equals(dto.getIsActive())
                    && existingUser.getRole() == Role.ADMIN
                    && Boolean.TRUE.equals(existingUser.getIsActive())) {
                long activeAdmins = userRepository.countByRoleAndIsActiveTrue(Role.ADMIN);
                if (activeAdmins <= 1) {
                    throw new IllegalStateException("Нельзя деактивировать единственного активного администратора в системе");
                }
            }
            existingUser.setIsActive(dto.getIsActive());
        }

        User saved = userRepository.save(existingUser);
        log.info("User updated: userId={}, updatedBy={}", saved.getId(), currentUser.getId());
        return toResponseDto(saved);
    }

    /**
     * Updates the currently authenticated user's own profile and issues a refreshed JWT token
     * so email changes keep the active session valid.
     */
    @Transactional
    public UserResponseDto updateCurrentUserProfile(Long id, UserUpdateDto dto) {
        UserResponseDto response = updateUser(id, dto);
        User updatedUser = getUserById(id);
        response.setToken(jwtService.generateToken(updatedUser));
        return response;
    }

    /**
     * Permanently deletes a user from the database after verifying no reservations or payments reference them.
     */
    @Transactional
    public void deleteUser(Long id) {
        User user = getUserById(id);

        if (user.getRole() == Role.ADMIN && Boolean.TRUE.equals(user.getIsActive())) {
            long activeAdminCount = userRepository.countByRoleAndIsActiveTrue(Role.ADMIN);
            if (activeAdminCount <= 1) {
                throw new IllegalStateException("Нельзя удалить единственного активного администратора в системе!");
            }
        }

        if (userUsageHandler != null) {
            userUsageHandler.assertUserCanBeDeleted(id);
        }

        userRepository.delete(user);
        log.info("User permanently deleted: userId={}", id);
    }

    public UserResponseDto toResponseDto(User user) {
        if (user == null) return null;
        return UserResponseDto.builder()
                .id(user.getId())
                .email(user.getEmail())
                .firstName(user.getFirstName())
                .lastName(user.getLastName())
                .phone(user.getPhone())
                .role(user.getRole())
                .isActive(user.getIsActive())
                .createdAt(user.getCreatedAt())
                .build();
    }

    private String generateSecurePassword() {
        StringBuilder sb = new StringBuilder(12);
        for (int i = 0; i < 12; i++) {
            sb.append(PASSWORD_CHARS.charAt(SECURE_RANDOM.nextInt(PASSWORD_CHARS.length())));
        }
        return sb.toString();
    }
}
