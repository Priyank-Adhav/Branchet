package dev.resumegit.workspace.ai;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import dev.resumegit.workspace.versioning.VersionConflictException;

@RestControllerAdvice(assignableTypes = AiChatController.class)
public class AiChatExceptionHandler {
    @ExceptionHandler(IllegalArgumentException.class)
    public ProblemDetail invalidRequest(IllegalArgumentException exception) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, exception.getMessage());
    }

    @ExceptionHandler(AiConversationNotFoundException.class)
    public ProblemDetail notFound(AiConversationNotFoundException exception) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, exception.getMessage());
    }

    @ExceptionHandler(VersionConflictException.class)
    public ProblemDetail conflict(VersionConflictException exception) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, exception.getMessage());
    }

    @ExceptionHandler(AiProviderException.class)
    public ProblemDetail providerFailure(AiProviderException exception) {
        return ProblemDetail.forStatusAndDetail(exception.timeout() ? HttpStatus.GATEWAY_TIMEOUT : HttpStatus.BAD_GATEWAY,
                exception.getMessage());
    }
}
