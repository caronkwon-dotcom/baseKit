# Isolated manual review server. Does not connect to the user's PostgreSQL database.
$manualReviewVariables = @{
    SPRING_PROFILES_ACTIVE = 'test,common'
    SPRING_DATASOURCE_URL = 'jdbc:h2:mem:manual-review;MODE=PostgreSQL;DATABASE_TO_UPPER=TRUE;DB_CLOSE_DELAY=-1'
    SPRING_DATASOURCE_USERNAME = 'sa'
    SPRING_DATASOURCE_PASSWORD = ''
    SPRING_DATASOURCE_DRIVER_CLASS_NAME = 'org.h2.Driver'
    BASEKIT_MANUAL_LOCAL_REVIEW_ENABLED = 'true'
    SERVER_ADDRESS = '127.0.0.1'
    SERVER_PORT = '8081'
}
$manualReviewPrevious = @{}
foreach ($manualReviewName in $manualReviewVariables.Keys) {
    $manualReviewPrevious[$manualReviewName] = [Environment]::GetEnvironmentVariable($manualReviewName, 'Process')
    [Environment]::SetEnvironmentVariable($manualReviewName, $manualReviewVariables[$manualReviewName], 'Process')
}
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    node scripts/run-backend-maven.mjs spring-boot:run '-Dspring-boot.run.useTestClasspath=true'
    $manualReviewExitCode = $LASTEXITCODE
} finally {
    Pop-Location
    foreach ($manualReviewName in $manualReviewVariables.Keys) {
        [Environment]::SetEnvironmentVariable($manualReviewName, $manualReviewPrevious[$manualReviewName], 'Process')
    }
}
exit $manualReviewExitCode
