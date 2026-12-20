package dev.resumegit.workspace.ai;

import dev.resumegit.workspace.versioning.VersionConflictException;
import dev.resumegit.workspace.versioning.VersionStoreException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.context.annotation.Profile;

@RestControllerAdvice(assignableTypes = {AiProposalController.class, AiModelController.class})
@Profile("api")
public class AiProposalExceptionHandler {
    @ExceptionHandler(IllegalArgumentException.class)
    public ProblemDetail invalidRequest(IllegalArgumentException exception) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, exception.getMessage());
    }

    @ExceptionHandler(VersionConflictException.class)
    public ProblemDetail conflict(VersionConflictException exception) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, exception.getMessage());
    }

    @ExceptionHandler(VersionStoreException.class)
    public ProblemDetail notFound(VersionStoreException exception) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, exception.getMessage());
    }

    @ExceptionHandler(AiProviderException.class)
    public ProblemDetail providerFailure(AiProviderException exception) {
        return ProblemDetail.forStatusAndDetail(exception.timeout() ? HttpStatus.GATEWAY_TIMEOUT : HttpStatus.BAD_GATEWAY,
                exception.getMessage());
    }
}
