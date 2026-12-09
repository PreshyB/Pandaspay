import { useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { api, imageUrl } from '../api/client';
import type { Product } from '../api/types';
import { pickPhotos } from '../lib/photos';
import { useTokens } from '../theme/tokens';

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
          <View key={p.id} style={styles.item}>
            <Image source={{ uri: imageUrl(p.id) }} style={styles.img} />
            {i === 0 && (
              <View style={[styles.cover, { backgroundColor: t.primary }]}>
                <Text style={styles.coverText}>Cover</Text>
              </View>
            )}
            <View style={styles.actions}>
              {i > 0 && (
                <TouchableOpacity disabled={busy} onPress={() => run(() => api.makeCoverImage(product.id, p.id))}>
                  <Text style={styles.actionText}>Make cover</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity disabled={busy} onPress={() => run(() => api.deleteProductImage(product.id, p.id))}>
                <Text style={styles.actionText}>Remove</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </View>
      {photos.length < MAX_PHOTOS && (
        <View style={styles.addRow}>
          <TouchableOpacity style={[styles.addBtn, { borderColor: t.primary, opacity: busy ? 0.5 : 1 }]} disabled={busy} onPress={() => add('library')}>
            <Text style={{ color: t.primary, fontWeight: '600' }}>{busy ? 'Working…' : 'Choose photos'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.addBtn, { borderColor: t.primary, opacity: busy ? 0.5 : 1 }]} disabled={busy} onPress={() => add('camera')}>
            <Text style={{ color: t.primary, fontWeight: '600' }}>Take a photo</Text>
          </TouchableOpacity>
        </View>
      )}
      {error && <Text style={{ color: t.alert, marginTop: 8 }}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  item: { width: '31%', aspectRatio: 1, borderRadius: 10, overflow: 'hidden', backgroundColor: '#ddd' },
  img: { width: '100%', height: '100%' },
  cover: { position: 'absolute', top: 5, left: 5, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2 },
  coverText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  actions: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(23,19,44,0.75)', paddingVertical: 4, alignItems: 'center', gap: 2 },
  actionText: { color: '#fff', fontSize: 11 },
  addRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
  addBtn: { flex: 1, borderWidth: 1.5, borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
});
