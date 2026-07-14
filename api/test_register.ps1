$body = @{
    name = "TestUser"
    email = "test999@test.com"
    password = "test1234"
} | ConvertTo-Json

try {
    $response = Invoke-WebRequest -Uri "http://192.168.69.200:5000/api/auth/register" -Method POST -ContentType "application/json" -Body $body -UseBasicParsing -TimeoutSec 5
    Write-Host "Status: $($response.StatusCode)"
    Write-Host "Body: $($response.Content)"
} catch {
    Write-Host "Error: $($_.Exception.Message)"
    if ($_.Exception.Response) {
        $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
        Write-Host "Response: $($reader.ReadToEnd())"
    }
}
