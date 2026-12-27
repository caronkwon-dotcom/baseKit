package com.caron.basekit.core.manual;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.web.server.ResponseStatusException;
import java.nio.file.*;
import static org.junit.jupiter.api.Assertions.*;

class ManualServiceTest {
    @TempDir Path root;
    ManualService service() { return new ManualService(root.toString(), new ObjectMapper()); }
    @Test void saveReadRestartAndHistory() throws Exception {
        ManualService repository = service();
        var first = repository.save("DEV_LAYOUT_READ", "USER", new ManualService.Save("제목", "# 첫 버전", ""));
        var second = repository.save("DEV_LAYOUT_READ", "USER", new ManualService.Save("수정", "# 두 번째", first.VERSION()));
        assertEquals("# 두 번째", service().read("DEV_LAYOUT_READ", "USER").CONTENT());
        assertNotEquals(first.VERSION(), second.VERSION());
        try (var files = Files.list(root.resolve("history/DEV_LAYOUT_READ__USER"))) { assertEquals(2, files.count()); }
        assertEquals(1, repository.list().size());
    }
    @Test void staleVersionRejectsWithoutChangingSavedDocument() throws Exception {
        var repository = service();
        var saved = repository.save("DEMO", "USER", new ManualService.Save("title", "content", ""));
        var error = assertThrows(ResponseStatusException.class, () -> repository.save("DEMO", "USER", new ManualService.Save("lost update", "changed", "")));
        assertEquals(409, error.getStatusCode().value());
        assertEquals(saved, repository.read("DEMO", "USER"));
    }
    @Test void kindsAreIndependentAndInvalidPathsAndContentAreRejected() throws Exception {
        var repository = service();
        repository.save("DEMO", "USER", new ManualService.Save("user", "# user", ""));
        repository.save("DEMO", "DEVELOPER", new ManualService.Save("dev", "# dev", ""));
        assertEquals(2, repository.list().size());
        assertThrows(ResponseStatusException.class, () -> repository.read("../catalog", "USER"));
        assertThrows(ResponseStatusException.class, () -> repository.read("DEMO", "../USER"));
        assertThrows(ResponseStatusException.class, () -> repository.save("OTHER", "USER", new ManualService.Save("", "body", "")));
        assertThrows(ResponseStatusException.class, () -> repository.save("OTHER", "USER", new ManualService.Save("title", "가".repeat(400_000), "")));
        assertEquals(404, assertThrows(ResponseStatusException.class, () -> repository.read("OTHER", "USER")).getStatusCode().value());
    }
}
