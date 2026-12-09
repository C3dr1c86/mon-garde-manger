# Génère les icônes PNG de Mon Garde-Manger (bocal sur fond vert).
# Usage : python3 scripts/generer-icones.py web/static/icons   (nécessite Pillow)
# Même dessin que web/static/favicon.svg : modifier les deux ensemble.
import sys
from PIL import Image, ImageDraw
OUT = sys.argv[1]
VERT, CREME, COUVERCLE, ETIQUETTE = "#2f6b3a", "#f7f7f4", "#e0a63a", "#3f8a4c"
S = 4  # sur-échantillonnage pour des bords lisses

def bocal(d, cx, cy, k):
    """Dessine le bocal centré en (cx, cy), à l'échelle k (1 = 512 px)."""
    def r(x0, y0, x1, y1, rad, c):
        d.rounded_rectangle([cx + x0*k, cy + y0*k, cx + x1*k, cy + y1*k], radius=rad*k, fill=c)
    r(-80, -116, 80, -66, 14, COUVERCLE)       # couvercle
    r(-100, -60, 100, 164, 40, CREME)          # bocal
    r(-70, 4, 70, 94, 12, ETIQUETTE)           # étiquette
    r(-40, 40, 40, 58, 9, CREME)               # trait sur l'étiquette

def icone(taille, arrondi, echelle, nom):
    n = 512 * S
    img = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, n - 1, n - 1], radius=arrondi * S, fill=VERT)
    bocal(d, n / 2, n / 2 - 24 * S * echelle, S * echelle)
    img.resize((taille, taille), Image.LANCZOS).save(f"{OUT}/{nom}")

icone(192, 96, 1.0, "icon-192.png")
icone(512, 96, 1.0, "icon-512.png")
icone(512, 0, 0.78, "icon-maskable-512.png")   # contenu dans la zone sûre (80 %)
icone(180, 0, 0.85, "apple-touch-icon.png")    # iOS arrondit lui-même les coins
