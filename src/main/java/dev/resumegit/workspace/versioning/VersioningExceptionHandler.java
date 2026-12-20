package dev.resumegit.workspace.versioning;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import io.micrometer.core.instrument.MeterRegistry;

@RestControllerAdvice(assignableTypes = ProjectController.class)
public class VersioningExceptionHandler {

    private final MeterRegistry meters;
    public VersioningExceptionHandler(MeterRegistry meters) { this.meters = meters; }

    @ExceptionHandler(VersionConflictException.class)
    public ProblemDetail handleConflict(VersionConflictException exception) {
        meters.counter("resume.versioning.conflicts").increment();
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, exception.getMessage());
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ProblemDetail handleInvalidRequest(IllegalArgumentException exception) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, exception.getMessage());
    }

    @ExceptionHandler(VersionStoreException.class)
    public ProblemDetail handleStorageFailure(VersionStoreException exception) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, exception.getMessage());
    }
}
