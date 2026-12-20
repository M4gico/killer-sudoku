"""Build the digits-only family « Sudok Chiffres », weights 100 to 900, from the bundled Sudok Mono.

Cascadia Mono stops at 200 and 700. Its outlines vary linearly with the weight, so the missing ones
extend the line drawn by Regular (400) and Bold (700). Needs fonttools 4.65.0. See assets/fonts/README.md.
"""
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import GlyphCoordinates

fonts = Path(__file__).resolve().parents[1] / 'assets' / 'fonts'
family = 'Sudok Chiffres'


def outlines(font):
    glyf, cmap = font['glyf'], font.getBestCmap()
    return {code: glyf[cmap[code]].getCoordinates(glyf)[0] for code in range(48, 58)}


light = outlines(TTFont(fonts / 'SudokMono-Regular.ttf'))
heavy = outlines(TTFont(fonts / 'SudokMono-Bold.ttf'))
for weight in range(100, 1000, 100):
    font = TTFont(fonts / 'SudokMono-Regular.ttf', recalcTimestamp=False)
    options = subset.Options()
    options.layout_features = []
    options.name_IDs = ['*']
    selection = subset.Subsetter(options)
    selection.populate(unicodes=range(48, 58))
    selection.subset(font)
    glyf, cmap = font['glyf'], font.getBestCmap()
    k = (weight - 400) / 300
    for code in range(48, 58):
        glyph = glyf[cmap[code]]
        glyph.coordinates = GlyphCoordinates([(round(a + (c - a) * k), round(b + (d - b) * k))
                                              for (a, b), (c, d) in zip(light[code], heavy[code])])
        glyph.recalcBounds(glyf)
        font['hmtx'][cmap[code]] = (font['hmtx'][cmap[code]][0], glyph.xMin)
    ps = f'SudokChiffres-{weight}'
    for key, value in {1: family, 2: str(weight), 3: ps, 4: f'{family} {weight}', 6: ps, 16: family, 17: str(weight)}.items():
        font['name'].setName(value, key, 3, 1, 0x409)
    font['OS/2'].usWeightClass = weight
    font['OS/2'].fsSelection = (font['OS/2'].fsSelection & ~96) | {400: 64, 700: 32}.get(weight, 0)
    font['head'].macStyle = int(weight == 700)
    font.save(fonts / (ps + '.ttf'))
