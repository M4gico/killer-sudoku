"""Rebuild the bundled Latin fonts with fonttools 4.65.0. See assets/fonts/README.md."""
from pathlib import Path
from shutil import copyfile
from sys import argv

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

source = Path(argv[1])
dest = Path(__file__).resolve().parents[1] / 'assets' / 'fonts'
dest.mkdir(parents=True, exist_ok=True)
chars = subset.parse_unicodes('U+0020-017F,U+0300-036F,U+2000-206F,U+20AC,U+2190-2199,U+2212,U+2260,U+2264-2265,U+2713,U+2717')


def latin(name):
    copyfile(source / (name + '.txt'), dest / (name + '-OFL.txt'))
    font = TTFont(source / (name + '.ttf'), recalcTimestamp=False)
    options = subset.Options()
    options.hinting = False
    options.layout_features = ['kern', 'mark', 'mkmk', 'ccmp', 'locl']
    selection = subset.Subsetter(options)
    selection.populate(unicodes=chars)
    selection.subset(font)
    assert font['head'].unitsPerEm == 2048
    return font


def save(font, family, style, weight):
    # Give the modified fonts their own family and PostScript names.
    ps = family.replace(' ', '') + '-' + style
    names = font['name']
    names.names = [n for n in names.names if n.nameID == 5]
    # Metro packages the TTFs alone. Carry both notices in the mixed family.
    notice, licence = (source / 'cascadiamono.txt').read_text(encoding='utf8').split('\n\n', 1)
    if family == 'Sudok Sans':
        notice += '\n' + (source / 'inter.txt').read_text(encoding='utf8').split('\n\n', 1)[0]
    for key, value in {0: notice, 1: family, 2: style, 3: ps, 4: family + ' ' + style, 6: ps,
                       13: licence, 14: 'https://openfontlicense.org/', 16: family, 17: style}.items():
        names.setName(value, key, 3, 1, 0x409)
    del font['STAT']
    font['OS/2'].usWeightClass = weight
    font['OS/2'].fsSelection = (font['OS/2'].fsSelection & ~96) | {400: 64, 700: 32}.get(weight, 0)
    font['head'].macStyle = int(weight == 700)
    font.save(dest / (ps + '.ttf'))


mono = latin('cascadiamono')
body = latin('inter')
for weight, style in [(400, 'Regular'), (500, 'Medium'), (600, 'SemiBold'), (700, 'Bold')]:
    digits = instantiateVariableFont(mono, {'wght': weight})
    text = instantiateVariableFont(body, {'wght': weight, 'opsz': 14})
    # Keep identical figures in prose, inputs and the board without splitting text at runtime.
    for code in range(48, 58):
        src, dst = digits.getBestCmap()[code], text.getBestCmap()[code]
        assert not digits['glyf'][src].isComposite()
        text['glyf'][dst] = digits['glyf'][src]
        text['hmtx'][dst] = digits['hmtx'][src]
    zero = digits['glyf'][digits.getBestCmap()[48]]
    points, ends, _ = zero.getCoordinates(digits['glyf'])
    assert len(ends) == 3
    x, y = zip(*points[ends[0]+1:ends[1]+1])
    assert 400 < min(x) < max(x) < 800 and 475 < min(y) < max(y) < 925, 'Expected dotted zero'
    save(digits, 'Sudok Mono', style, weight)
    save(text, 'Sudok Sans', style, weight)
