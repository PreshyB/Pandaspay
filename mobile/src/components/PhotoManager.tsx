import { useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { api, imageUrl } from '../api/client';
import type { Product } from '../api/types';
import { pickPhotos } from '../lib/photos';
import { useTokens } from '../theme/tokens';
import { Button } from './ui';

export const MAX_PHOTOS = 8;

/** Add, remove and re-order the cover photo of a product that already exists. */
export function PhotoManager({ product, onChanged }: { product: Product; onChanged: () => void }) {
  const t = useTokens();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const photos = [...(product.images ?? [])].sort((a, b) => a.position - b.position);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not work.');
    } finally {
      setBusy(false);
    }
  }

  const add = (source: 'library' | 'camera') =>
    run(async () => {
      const picked = await pickPhotos(MAX_PHOTOS - photos.length, source);
      for (const p of picked) await api.uploadProductImage(product.id, p);
    });

  return (
    <View style={styles.wrap}>
      <View style={styles.grid}>
        {photos.map((p, i) => (
          <View key={p.id} style={[styles.item, { borderColor: t.line, backgroundColor: t.surface }]}>
            <View>
              <Image source={{ uri: imageUrl(p.id) }} style={styles.img} />
              {i === 0 && (
                <View style={[styles.cover, { backgroundColor: t.primary }]}>
                  <Text style={{ color: t.onPrimary, fontSize: 11, fontWeight: '800' }}>COVER</Text>
                </View>
              )}
            </View>
            <View style={styles.actions}>
              {i > 0 && (
                <TouchableOpacity style={styles.act} disabled={busy} onPress={() => run(() => api.makeCoverImage(product.id, p.id))} accessibilityRole="button" accessibilityLabel={`Make photo ${i + 1} the cover`}>
                  <Text style={{ color: t.primary, fontWeight: '700', fontSize: 13 }}>Make cover</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={styles.act} disabled={busy} onPress={() => run(() => api.deleteProductImage(product.id, p.id))} accessibilityRole="button" accessibilityLabel={`Remove photo ${i + 1}`}>
                <Text style={{ color: t.alert, fontWeight: '700', fontSize: 13 }}>Remove</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </View>
      {photos.length < MAX_PHOTOS && (
        <View style={styles.addRow}>
          <Button title={busy ? 'Working…' : 'Choose photos'} variant="soft" disabled={busy} onPress={() => add('library')} style={{ flex: 1 }} />
          <Button title="Take a photo" variant="soft" disabled={busy} onPress={() => add('camera')} style={{ flex: 1 }} />
        </View>
      )}
      {error && <Text style={{ color: t.alert, marginTop: 8, fontWeight: '600' }}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  item: { width: '48%', borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  img: { width: '100%', aspectRatio: 1, backgroundColor: '#ddd' },
  cover: { position: 'absolute', top: 8, left: 8, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  actions: { flexDirection: 'row', justifyContent: 'space-around' },
  act: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  addRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
});
