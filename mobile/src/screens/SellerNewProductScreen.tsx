import { useState } from 'react';
import { Image, ScrollView, Share, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useTokens } from '../theme/tokens';
import { api } from '../api/client';
import { useDevIdentity } from '../lib/useDevIdentity';
import { pickPhotos, type PickedPhoto } from '../lib/photos';
import { MAX_PHOTOS } from '../components/PhotoManager';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'SellerNewProduct'>;

export default function SellerNewProductScreen({ navigation }: Props) {
  const t = useTokens();
  const { user: seller, loading } = useDevIdentity('seller');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('1');
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [photoNote, setPhotoNote] = useState<string | null>(null);
  const [createdSlug, setCreatedSlug] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleCreateProduct() {
    setError(null);
    setSubmitting(true);
    try {
      if (!seller) throw new Error('Start selling first.');
      const sellerId = seller.id;
      const priceMinor = Math.round(Number(price) * 100).toString();
      const product = await api.createProduct({
        sellerId,
        title,
        description,
        priceMinor,
        stockQuantity: Number(stock),
      });
      // Photos go up once the product exists, in the order chosen, so the first is the cover.
      let failed = 0;
      for (const p of photos) {
        try {
          await api.uploadProductImage(product.id, p);
        } catch {
          failed += 1;
        }
      }
      setPhotoNote(failed ? `${failed} photo${failed === 1 ? '' : 's'} could not be uploaded. Add ${failed === 1 ? 'it' : 'them'} again from Products → Photos.` : null);
      setPhotos([]);
      setCreatedSlug(product.slug);
      setTitle('');
      setDescription('');
      setPrice('');
      setStock('1');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the product.');
    } finally {
      setSubmitting(false);
    }
  }

  async function addPhotos(source: 'library' | 'camera') {
    try {
      const picked = await pickPhotos(MAX_PHOTOS - photos.length, source);
      setPhotos((cur) => [...cur, ...picked].slice(0, MAX_PHOTOS));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open your photos.');
    }
  }

  async function shareProductCode() {
    if (!createdSlug) return;
    try {
      await Share.share({ message: `Find my product on PayTight using code ${createdSlug}.` });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open sharing.');
    }
  }

  if (loading) return null;
  if (!seller) {
    return (
      <View style={[styles.container, { backgroundColor: t.paper }]}>
        <Text style={[styles.title, { color: t.ink }]}>Start selling first</Text>
        <Text style={[styles.body, { color: t.inkSoft }]}>Only approved sellers can list products.</Text>
        <TouchableOpacity style={[styles.button, { backgroundColor: t.primary }]} onPress={() => navigation.navigate('SellerApply')}>
          <Text style={styles.buttonText}>Start selling</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={{ backgroundColor: t.paper }} contentContainerStyle={styles.container}>
      <Text style={[styles.title, { color: t.ink }]}>List a product</Text>
      <Text style={[styles.body, { color: t.inkSoft }]}>
        Create a product and get a unique code to share on WhatsApp, Instagram, Facebook or TikTok.
      </Text>

      <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.line }]}>
        <Field label="Product title" value={title} onChangeText={setTitle} tokens={t} placeholder="Ankara fabric, 6 yards" />
        <Field label="Description" value={description} onChangeText={setDescription} tokens={t} multiline />
        <Field label="Price (NGN)" value={price} onChangeText={setPrice} tokens={t} keyboardType="numeric" />
        <Field label="Stock" value={stock} onChangeText={setStock} tokens={t} keyboardType="numeric" />

        <Text style={{ color: t.muted, fontSize: 13, marginBottom: 6 }}>Photos (the first is the cover)</Text>
        <View style={styles.photoRow}>
          {photos.map((p, i) => (
            <TouchableOpacity key={p.uri} onPress={() => setPhotos((cur) => cur.filter((x) => x.uri !== p.uri))} accessibilityLabel={`Remove photo ${i + 1}`}>
              <Image source={{ uri: p.uri }} style={styles.photo} />
              <View style={styles.photoX}><Text style={{ color: '#fff', fontSize: 11 }}>✕</Text></View>
            </TouchableOpacity>
          ))}
        </View>
        {photos.length < MAX_PHOTOS && (
          <View style={styles.photoRow}>
            <TouchableOpacity style={[styles.photoBtn, { borderColor: t.primary }]} onPress={() => addPhotos('library')}>
              <Text style={{ color: t.primary, fontWeight: '600' }}>Choose photos</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.photoBtn, { borderColor: t.primary }]} onPress={() => addPhotos('camera')}>
              <Text style={{ color: t.primary, fontWeight: '600' }}>Take a photo</Text>
            </TouchableOpacity>
          </View>
        )}

        {error && <Text style={{ color: t.alert, marginBottom: 10 }}>{error}</Text>}

        <TouchableOpacity
          style={[styles.button, { backgroundColor: t.primary, opacity: submitting ? 0.6 : 1 }]}
          disabled={submitting || !title || !price || !seller}
          onPress={handleCreateProduct}
        >
          <Text style={styles.buttonText}>{submitting ? 'Creating…' : 'Create product & get code'}</Text>
        </TouchableOpacity>

        {createdSlug && (
          <View style={styles.createdProduct}>
            {photoNote && <Text style={{ color: t.amber }}>{photoNote}</Text>}
            <Text style={{ color: t.ink }}>
              Product code: <Text style={[styles.mono, { color: t.primary }]}>{createdSlug}</Text>
            </Text>
            <TouchableOpacity
              style={[styles.shareButton, { borderColor: t.lineStrong }]}
              onPress={shareProductCode}
            >
              <Text style={{ color: t.primary, fontWeight: '600' }}>Share product code</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

function Field({
  label,
  value,
  onChangeText,
  tokens: t,
  ...rest
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  tokens: ReturnType<typeof useTokens>;
  placeholder?: string;
  multiline?: boolean;
  keyboardType?: 'default' | 'numeric';
  autoCapitalize?: 'none' | 'sentences';
}) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={[styles.label, { color: t.muted }]}>{label}</Text>
      <TextInput
        style={[styles.input, { borderColor: t.lineStrong, color: t.ink }, rest.multiline && { minHeight: 70, textAlignVertical: 'top' }]}
        value={value}
        onChangeText={onChangeText}
        placeholderTextColor={t.muted}
        {...rest}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingTop: 72, paddingBottom: 48 },
  title: { fontSize: 24, fontWeight: '600', marginBottom: 6 },
  body: { fontSize: 15, lineHeight: 21, marginBottom: 18 },
  card: { borderWidth: 1, borderRadius: 16, padding: 18 },
  label: { fontSize: 13, marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
  button: { borderRadius: 10, paddingVertical: 13, alignItems: 'center', marginTop: 4 },
  buttonText: { color: 'white', fontWeight: '600', fontSize: 15 },
  mono: { fontFamily: 'Courier', fontWeight: '600' },
  photoRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  photo: { width: 72, height: 72, borderRadius: 10 },
  photoX: { position: 'absolute', top: 3, right: 3, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 9, width: 18, height: 18, alignItems: 'center', justifyContent: 'center' },
  photoBtn: { flex: 1, borderWidth: 1.5, borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  createdProduct: { marginTop: 14, gap: 12 },
  shareButton: { borderWidth: 1, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
});
