package dev.resumegit.workspace.ai;

import java.util.List;

public record AiModelCatalog(String provider, boolean available, List<AiModelOption> models) {
}
