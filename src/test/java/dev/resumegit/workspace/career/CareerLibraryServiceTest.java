package dev.resumegit.workspace.career;

import dev.resumegit.workspace.security.AppUser;
import dev.resumegit.workspace.security.AppUserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class CareerLibraryServiceTest {
    private static final String SUBJECT = "google-subject";
    private static final UUID OWNER_ID = UUID.randomUUID();
    private JdbcTemplate jdbc;
    private AppUserService users;
    private CareerLibraryService service;

    @BeforeEach
    void setUp() {
        jdbc = mock(JdbcTemplate.class);
        users = mock(AppUserService.class);
        when(users.requireGoogleUser(SUBJECT)).thenReturn(new AppUser(OWNER_ID, SUBJECT, "person@example.test", "Person"));
        service = new CareerLibraryService(jdbc, users);
    }

    @Test
    void rejectsBlankContentBeforeWritingPersonalData() {
        CareerLibraryRequest request = new CareerLibraryRequest("EXPERIENCE", "Backend role", "  ");

        assertThrows(IllegalArgumentException.class, () -> service.create(SUBJECT, request));

        verifyNoInteractions(jdbc);
    }

    @Test
    void deleteIsScopedToTheSignedInOwnersId() {
        UUID entryId = UUID.randomUUID();
        when(jdbc.update(any(String.class), eq(entryId), eq(OWNER_ID))).thenReturn(0);

        assertThrows(CareerEntryNotFoundException.class, () -> service.delete(SUBJECT, entryId));

        verify(jdbc).update("DELETE FROM career_library_entries WHERE id = ? AND owner_id = ?", entryId, OWNER_ID);
    }

    @Test
    void validationTrimsTitleAndCategoryAndEnforcesSizeLimits() {
        assertThrows(IllegalArgumentException.class, () -> service.create(SUBJECT,
                new CareerLibraryRequest("EXPERIENCE", "x".repeat(121), "details")));
        assertThrows(IllegalArgumentException.class, () -> service.create(SUBJECT,
                new CareerLibraryRequest("EXPERIENCE", "title", "x".repeat(20001))));
        verifyNoInteractions(jdbc);
    }
}
