// Affiche les petits textes HTML du tutoriel (p, b, s, span.eq/yes/no, ul/li, &nbsp;) en composants natifs.
import type { ReactNode } from 'react';
import { View, type TextStyle } from 'react-native';

import { T } from '@/components/ui';
import { useTheme } from '@/theme/useTheme';

interface Node { tag: string; cls: string; kids: (Node | string)[] }

function parse(html: string): Node {
  const root: Node = { tag: 'root', cls: '', kids: [] }, stack = [root];
  const re = /<(\/?)(\w+)([^>]*)>|([^<]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const top = stack[stack.length - 1];
    if (m[4] != null) {
      const txt = m[4].replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
      if (txt.trim() || (top.tag !== 'root' && top.tag !== 'ul')) top.kids.push(txt);
    } else if (m[1]) stack.pop();
    else {
      const n: Node = { tag: m[2], cls: (/class="([^"]*)"/.exec(m[3]) || [])[1] || '', kids: [] };
      top.kids.push(n); stack.push(n);
    }
  }
  return root;
}

export function Rich({ html, size, color, old, strip }: { html: string; size: number; color?: string; old?: boolean; strip?: boolean }) {
  const t = useTheme();
  const base = old ? t.c.muted : color || t.c.ink;
  const inline = (k: Node | string, key: number, st: TextStyle = {}): ReactNode => {
    if (typeof k === 'string') return k;
    let s: TextStyle = { ...st };
    if (k.tag === 'b') s = { ...s, fontWeight: '700', ...(strip ? { color: t.c.accent } : {}) };
    if (k.tag === 's') s = { ...s, textDecorationLine: 'line-through' };
    if (k.cls === 'no') s = { ...s, color: t.c.err };
    if (k.cls === 'yes') s = { ...s, color: t.c.ok };
    return <T key={key} style={[{ fontSize: size, color: base, fontWeight: strip ? '600' : '400' }, s]}>{k.kids.map((c, j) => inline(c, j, s))}</T>;
  };
  const block = (k: Node | string, key: number): ReactNode => {
    if (typeof k === 'string') return <T key={key} style={{ fontSize: size, color: base }}>{k}</T>;
    if (k.tag === 'p') return <T key={key} style={{ fontSize: size, lineHeight: size * 1.55, color: base, marginBottom: 8 }}>{k.kids.map((c, j) => inline(c, j))}</T>;
    if (k.tag === 'ul') return (
      <View key={key} style={{ marginBottom: 8, paddingLeft: 4 }}>
        {k.kids.filter(c => typeof c !== 'string').map((li, j) => (
          <View key={j} style={{ flexDirection: 'row', marginBottom: 4 }}>
            <T style={{ fontSize: size, lineHeight: size * 1.55, color: base, width: 14 }}>•</T>
            <T style={{ flex: 1, fontSize: size, lineHeight: size * 1.55, color: base }}>{(li as Node).kids.map((c, i) => inline(c, i))}</T>
          </View>
        ))}
      </View>
    );
    return <T key={key} style={{ fontSize: size, color: base, textAlign: 'center' }}>{inline(k, 0)}</T>;
  };
  return <>{parse(html).kids.map(block)}</>;
}

/** Paragraphes des temps précédents d'une étape : ils restent affichés, en gris. */
export const parseParagraphs = parse;
