package dev.resumegit.workspace.ai;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Repository
public class AiChatTurnWriter {
    private final JdbcTemplate jdbc;

    public AiChatTurnWriter(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional
    public void append(UUID conversationId, String userText, String assistantText, String provider, String model) {
        jdbc.update("INSERT INTO ai_chat_messages (id, conversation_id, role, content) VALUES (?, ?, 'user', ?)",
                UUID.randomUUID(), conversationId, userText);
        jdbc.update("""
                INSERT INTO ai_chat_messages (id, conversation_id, role, content, provider, model)
                VALUES (?, ?, 'assistant', ?, ?, ?)
                """, UUID.randomUUID(), conversationId, assistantText, provider, model);
        jdbc.update("UPDATE ai_conversations SET updated_at = now() WHERE id = ?", conversationId);
    }
}
