package com.caron.basekit.core.manual;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import java.io.IOException;
import java.nio.file.*;
import java.time.Instant;
import java.util.*;

/** Single-server file repository. Immutable MD revisions + atomic catalog switch. */
@Service
public class ManualService {
    public record Document(String PROGRAM_KEY, String KIND, String TITLE, String CONTENT, String VERSION, String MODIFIED_AT, String SOURCE) {}
    public record Entry(String PROGRAM_KEY, String KIND, String TITLE, String FILE, String VERSION, String MODIFIED_AT) {}
    public record Save(String TITLE, String CONTENT, String EXPECTED_VERSION) {}
    private final Path root;
    private final ObjectMapper mapper;
    public ManualService(@Value("${basekit.manuals.storage-path:./data/manuals}") String directory, ObjectMapper mapper) {
        this.root = Path.of(directory).toAbsolutePath().normalize(); this.mapper = mapper;
    }
    private String key(String program, String kind) {
        if (!program.matches("[A-Z][A-Z0-9_]{0,99}") || !Set.of("USER", "DEVELOPER").contains(kind))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "잘못된 프로그램 또는 문서 종류입니다.");
        return program + "__" + kind;
    }
    private Path safe(String file) throws IOException {
        Path resolved = root.resolve(file).normalize();
        if (!resolved.startsWith(root)) throw new IOException("Invalid manual path");
        for (Path p = resolved; p != null; p = p.getParent())
            if (Files.isSymbolicLink(p)) throw new IOException("Symbolic links are not permitted");
        if (Files.exists(root)) {
            Path ancestor = resolved;
            while (ancestor != null && !Files.exists(ancestor)) ancestor = ancestor.getParent();
            if (ancestor == null || !ancestor.toRealPath().startsWith(root.toRealPath())) throw new IOException("Manual path leaves storage root");
        }
        return resolved;
    }
    private Map<String, Entry> catalog() throws IOException {
        Path file = safe("catalog.json");
        return Files.exists(file) ? mapper.readValue(Files.readString(file), new TypeReference<LinkedHashMap<String, Entry>>() {}) : new LinkedHashMap<>();
    }
    public synchronized List<Entry> list() throws IOException { return List.copyOf(catalog().values()); }
    public synchronized Document read(String program, String kind) throws IOException {
        Entry entry = catalog().get(key(program, kind));
        if (entry == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "서버 수정본이 없습니다.");
        return new Document(program, kind, entry.TITLE(), Files.readString(safe(entry.FILE())), entry.VERSION(), entry.MODIFIED_AT(), "OVERRIDE");
    }
    public synchronized Document save(String program, String kind, Save request) throws IOException {
        String id = key(program, kind);
        if (request.TITLE() == null || request.TITLE().isBlank() || request.TITLE().length() > 200 || request.CONTENT() == null || request.CONTENT().isBlank() || request.CONTENT().getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 1_048_576)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "제목과 본문은 필수이며 본문은 UTF-8 기준 1MB 이하여야 합니다.");
        Map<String, Entry> entries = catalog();
        Entry old = entries.get(id);
        if (!Objects.equals(old == null ? "" : old.VERSION(), request.EXPECTED_VERSION()))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "다른 사용자가 수정했습니다. 최신 문서를 다시 열어 주세요.");
        Files.createDirectories(safe("history/" + id));
        String version = UUID.randomUUID().toString();
        String relative = "history/" + id + "/" + version + ".md";
        Files.writeString(safe(relative), request.CONTENT(), StandardOpenOption.CREATE_NEW);
        entries.put(id, new Entry(program, kind, request.TITLE().trim(), relative, version, Instant.now().toString()));
        Path temp = safe("catalog-" + UUID.randomUUID() + ".tmp");
        try {
            mapper.writerWithDefaultPrettyPrinter().writeValue(temp.toFile(), entries);
            Files.move(temp, safe("catalog.json"), StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
        } finally { Files.deleteIfExists(temp); }
        return read(program, kind);
    }
}
