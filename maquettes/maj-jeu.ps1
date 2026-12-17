# Copie ../index.html (en base64) dans pistes-da.html, pour que les maquettes marchent sans serveur
# (ouverture directe du fichier ou aperçu de fichier). À relancer après une modification du jeu.
$dir  = Split-Path -Parent $MyInvocation.MyCommand.Path
$b64  = [Convert]::ToBase64String([IO.File]::ReadAllBytes((Join-Path $dir '..\index.html')))
$page = Join-Path $dir 'pistes-da.html'
$html = [IO.File]::ReadAllText($page, [Text.Encoding]::UTF8)
$open = '<script id="gameB64" type="text/plain">'
$a = $html.IndexOf($open)
if ($a -lt 0) { throw 'Balise #gameB64 introuvable dans pistes-da.html' }
$a += $open.Length
$b = $html.IndexOf('</script>', $a)
$html = $html.Substring(0, $a) + $b64 + $html.Substring($b)
[IO.File]::WriteAllText($page, $html, (New-Object Text.UTF8Encoding $false))
Write-Output ('Jeu copié dans pistes-da.html (' + [math]::Round($b64.Length / 1024) + ' Ko)')
