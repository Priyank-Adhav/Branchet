package dev.resumegit.workspace.ai;

import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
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
@Profile("api")
@RequestMapping("/api/ai")
public class AiChatController {
    private final AiChatService chats;

    public AiChatController(AiChatService chats) {
        this.chats = chats;
    }

    @GetMapping("/instructions")
    public AiUserInstructions instructions(@AuthenticationPrincipal OidcUser user) {
        return chats.instructions(user.getSubject());
    }

    @PutMapping("/instructions")
    public AiUserInstructions saveInstructions(@RequestBody SaveInstructionsRequest request,
                                               @AuthenticationPrincipal OidcUser user) {
        return chats.saveInstructions(user.getSubject(), request == null ? null : request.customInstructions());
    }

    @GetMapping("/chats")
    public List<AiConversation> list(@AuthenticationPrincipal OidcUser user) {
        return chats.list(user.getSubject());
    }

    @PostMapping("/chats")
    @ResponseStatus(HttpStatus.CREATED)
    public AiConversation create(@RequestBody CreateChatRequest request, @AuthenticationPrincipal OidcUser user) {
        return chats.create(user.getSubject(), request == null ? null : request.title());
    }

    @PatchMapping("/chats/{conversationId}")
    public AiConversation rename(@PathVariable UUID conversationId, @RequestBody RenameChatRequest request,
                                 @AuthenticationPrincipal OidcUser user) {
        return chats.rename(user.getSubject(), conversationId, request == null ? null : request.title());
    }

    @DeleteMapping("/chats/{conversationId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID conversationId, @AuthenticationPrincipal OidcUser user) {
        chats.delete(user.getSubject(), conversationId);
    }

    @GetMapping("/chats/{conversationId}/messages")
    public List<AiChatMessage> messages(@PathVariable UUID conversationId, @AuthenticationPrincipal OidcUser user) {
        return chats.messages(user.getSubject(), conversationId);
    }

    @PostMapping("/chats/{conversationId}/turns")
    public AiChatTurnResponse sendTurn(@PathVariable UUID conversationId, @RequestBody AiChatTurnRequest request,
                                        @AuthenticationPrincipal OidcUser user) {
        return chats.sendTurn(user.getSubject(), conversationId, request);
    }

    @GetMapping("/chats/{conversationId}/pending-actions")
    public List<AiPendingVariantAction> pendingActions(@PathVariable UUID conversationId,
                                                       @AuthenticationPrincipal OidcUser user) {
        return chats.pendingActions(user.getSubject(), conversationId);
    }

    @PostMapping("/pending-actions/{actionId}/confirm")
    public AiPendingVariantAction confirmAction(@PathVariable UUID actionId, @AuthenticationPrincipal OidcUser user) {
        return chats.confirmAction(user.getSubject(), actionId);
    }

    @DeleteMapping("/pending-actions/{actionId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cancelAction(@PathVariable UUID actionId, @AuthenticationPrincipal OidcUser user) {
        chats.cancelAction(user.getSubject(), actionId);
    }

    public record CreateChatRequest(String title) { }
    public record RenameChatRequest(String title) { }
    public record SaveInstructionsRequest(String customInstructions) { }
}
