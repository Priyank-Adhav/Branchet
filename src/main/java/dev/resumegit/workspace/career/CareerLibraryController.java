package dev.resumegit.workspace.career;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/career-library")
public class CareerLibraryController {
    private final CareerLibraryService library;

    public CareerLibraryController(CareerLibraryService library) {
        this.library = library;
    }

    @GetMapping
    public List<CareerLibraryEntry> list(@AuthenticationPrincipal OidcUser user) {
        return library.list(user.getSubject());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CareerLibraryEntry create(@RequestBody CareerLibraryRequest request, @AuthenticationPrincipal OidcUser user) {
        return library.create(user.getSubject(), request);
    }

    @PutMapping("/{entryId}")
    public CareerLibraryEntry update(@PathVariable UUID entryId, @RequestBody CareerLibraryRequest request,
                                     @AuthenticationPrincipal OidcUser user) {
        return library.update(user.getSubject(), entryId, request);
    }

    @DeleteMapping("/{entryId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID entryId, @AuthenticationPrincipal OidcUser user) {
        library.delete(user.getSubject(), entryId);
    }
}
