# Sync Drizzle schema to PostgreSQL / Supabase.
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
Set-Location $root

Write-Host "Pushing Drizzle schema to database..."
npx drizzle-kit push
if ($LASTEXITCODE -ne 0) {
  Write-Host "db push failed."
  exit $LASTEXITCODE
}

Write-Host "Done. Schema changes are applied. Run: npm run dev"
