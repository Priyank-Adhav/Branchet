package dev.resumegit.workspace.sharing;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class SharedResumeControllerTest {
    @TempDir Path output;

    @Test
    void publicResumeResponseStreamsPdfWithoutCachingOrIndexing() throws Exception {
        ShareLinkService service = mock(ShareLinkService.class);
        UUID compileId = UUID.randomUUID();
        Files.write(output.resolve(compileId + ".pdf"), "%PDF-test".getBytes());
        when(service.open("test-token")).thenReturn(compileId);

        var response = new SharedResumeController(service, output.toString()).open("test-token");

        assertEquals("noindex, nofollow", response.getHeaders().getFirst("X-Robots-Tag"));
        assertTrue(response.getHeaders().getCacheControl().contains("no-store"));
        assertEquals("application/pdf", response.getHeaders().getContentType().toString());
        assertTrue(response.getBody().exists());
    }
}
