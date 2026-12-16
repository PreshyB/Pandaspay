import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { BackBar, Button, Card, EmptyState, Field, LinkButton, SectionHead, StickyBar } from '../components/ui';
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
  const [optRows, setOptRows] = useState<Array<{ name: string; values: string }>>([{ name: '', values: '' }]);
  const [comboStock, setComboStock] = useState<Record<string, string>>({});
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [photoNote, setPhotoNote] = useState<string | null>(null);
  const [createdSlug, setCreatedSlug] = useState<string | null>(null);
  const [createdTitle, setCreatedTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Size, colour and so on: each option has comma-separated values, and every combination gets its own stock.
  const validRows = optRows
    .map((r) => ({ name: r.name.trim(), values: Array.from(new Set(r.values.split(',').map((v) => v.trim()).filter(Boolean))) }))
    .filter((r) => r.name && r.values.length > 0);
  const combos: Array<Record<string, string>> = validRows
    .reduce<Array<Record<string, string>>>((acc, row) => acc.flatMap((a) => row.values.map((v) => ({ ...a, [row.name]: v }))), [{}])
    .filter((c) => Object.keys(c).length > 0)
    .slice(0, 60);
  const comboKey = (c: Record<string, string>) => Object.keys(c).sort().map((k) => `${k}=${c[k]}`).join('&');
  const comboName = (c: Record<string, string>) => Object.values(c).join(' / ');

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
        options: validRows.length ? validRows : undefined,
        skus: combos.length
          ? combos.map((c) => ({ attributes: c, stockQuantity: Math.max(0, Math.floor(Number(comboStock[comboKey(c)] ?? '1') || 0)) }))
          : undefined,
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
      setCreatedTitle(title.trim());
      setTitle('');
      setDescription('');
      setPrice('');
      setStock('1');
      setOptRows([{ name: '', values: '' }]);
      setComboStock({});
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
      <View style={[styles.flex, { backgroundColor: t.paper }]}>
        <ScrollView contentContainerStyle={styles.container}>
          <BackBar />
          <EmptyState title="Start selling first" body="Only approved sellers can list products." actionTitle="Start selling" onAction={() => navigation.navigate('SellerApply')} />
        </ScrollView>
      </View>
    );
  }

  if (createdSlug) {
    return (
      <View style={[styles.flex, { backgroundColor: t.paper }]}>
        <ScrollView contentContainerStyle={styles.container}>
          <BackBar onPress={() => navigation.navigate('Main')} label="Dashboard" />
          <View style={{ alignItems: 'center', paddingVertical: 20 }}>
            <View style={[styles.tick, { backgroundColor: t.protectedSoft }]}><Text style={{ color: t.protected, fontSize: 40, fontWeight: '800' }}>✓</Text></View>
            <Text style={{ color: t.ink, fontSize: 26, fontWeight: '800', marginTop: 16, textAlign: 'center' }}>Product listed</Text>
            {createdTitle ? <Text style={{ color: t.inkSoft, marginTop: 4, textAlign: 'center' }} numberOfLines={2}>{createdTitle}</Text> : null}
          </View>
          <Card tone="primary" style={{ alignItems: 'center' }}>
            <Text style={{ color: t.muted, fontSize: 12, fontWeight: '700', letterSpacing: 0.8 }}>PRODUCT CODE</Text>
            <Text style={{ color: t.primary, fontSize: 30, fontWeight: '800', letterSpacing: 2, marginVertical: 6 }} selectable>{createdSlug}</Text>
            <Text style={{ color: t.inkSoft, textAlign: 'center', lineHeight: 21 }}>Send this code to buyers on WhatsApp, Instagram or TikTok.</Text>
          </Card>
          {photoNote && <Card tone="amber"><Text style={{ color: t.amber, fontWeight: '600', lineHeight: 21 }}>{photoNote}</Text></Card>}
          {error && <Text style={{ color: t.alert, fontWeight: '600' }}>{error}</Text>}
        </ScrollView>
        <StickyBar>
          <Button title="Share product code" onPress={shareProductCode} />
          <View style={{ height: 8 }} />
          <Button title="List another product" variant="secondary" onPress={() => setCreatedSlug(null)} />
          <LinkButton title="Back to dashboard" onPress={() => navigation.navigate('Main')} muted />
        </StickyBar>
      </View>
    );
  }

  const priceNum = Number(price);
  const ready = !!title.trim() && priceNum > 0;
  const missing = !title.trim() ? 'Add a title' : !(priceNum > 0) ? 'Add a price' : '';

  return (
    <KeyboardAvoidingView style={[styles.flex, { backgroundColor: t.paper }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <BackBar />
        <Text style={[styles.title, { color: t.ink }]}>List a product</Text>
        <Text style={[styles.body, { color: t.inkSoft }]}>You get a unique code to share on WhatsApp, Instagram, Facebook or TikTok.</Text>

        <SectionHead title="Photos" step={1} hint="The first photo is the cover. Clear photos sell faster." />
        <Card>
          {photos.length > 0 && (
            <View style={styles.photoRow}>
              {photos.map((p, i) => (
                <TouchableOpacity key={p.uri} onPress={() => setPhotos((cur) => cur.filter((x) => x.uri !== p.uri))} accessibilityRole="button" accessibilityLabel={`Remove photo ${i + 1}`}>
                  <Image source={{ uri: p.uri }} style={styles.photo} />
                  {i === 0 && <View style={[styles.cover, { backgroundColor: t.primary }]}><Text style={{ color: t.onPrimary, fontSize: 10, fontWeight: '800' }}>COVER</Text></View>}
                  <View style={styles.photoX}><Text style={{ color: '#fff', fontSize: 13, fontWeight: '800' }}>✕</Text></View>
                </TouchableOpacity>
              ))}
            </View>
          )}
          {photos.length < MAX_PHOTOS ? (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button title="Choose photos" variant="soft" onPress={() => addPhotos('library')} style={{ flex: 1 }} />
              <Button title="Take a photo" variant="soft" onPress={() => addPhotos('camera')} style={{ flex: 1 }} />
            </View>
          ) : (
            <Text style={{ color: t.muted }}>You’ve added the maximum of {MAX_PHOTOS} photos.</Text>
          )}
        </Card>

        <SectionHead title="Details" step={2} />
        <Card>
          <Field label="Product title" value={title} onChangeText={setTitle} placeholder="Ankara fabric, 6 yards" />
          <Field label="Description (optional)" value={description} onChangeText={setDescription} multiline hint="Size, material, condition: whatever a buyer would ask." />
          <Field label="Price (₦)" value={price} onChangeText={(v) => setPrice(v.replace(/[^0-9.]/g, ''))} keyboardType="numeric" placeholder="e.g. 15000" />
          {combos.length === 0 && <Field label="How many do you have?" value={stock} onChangeText={(v) => setStock(v.replace(/\D/g, ''))} keyboardType="numeric" />}
        </Card>

        <SectionHead title="Sizes or colours" step={3} hint="Optional. Add choices like Size: S, M, L and set stock for each." />
        <Card>
          {optRows.map((r, i) => (
            <View key={i} style={styles.optRow}>
              <View style={{ flex: 1 }}>
                <Field label={i === 0 ? 'Name' : `Choice ${i + 1} name`} value={r.name} placeholder="e.g. Size" onChangeText={(v) => setOptRows((rows) => rows.map((x, j) => (j === i ? { ...x, name: v } : x)))} />
              </View>
              <View style={{ flex: 1.5 }}>
                <Field label="Values" value={r.values} placeholder="S, M, L" onChangeText={(v) => setOptRows((rows) => rows.map((x, j) => (j === i ? { ...x, values: v } : x)))} />
              </View>
            </View>
          ))}
          {optRows.length < 3 && <LinkButton title="+ Add another choice (like Colour)" onPress={() => setOptRows((rows) => [...rows, { name: '', values: '' }])} align="left" />}
          {combos.length > 0 && (
            <View style={{ marginTop: 10 }}>
              <Text style={{ color: t.ink, fontWeight: '700', marginBottom: 8 }}>How many of each?</Text>
              {combos.map((c) => (
                <View key={comboKey(c)} style={[styles.comboRow, { borderColor: t.line }]}>
                  <Text style={{ color: t.ink, flex: 1, fontWeight: '600' }}>{comboName(c)}</Text>
                  <View style={{ width: 96 }}>
                    <Field label="" value={comboStock[comboKey(c)] ?? '1'} keyboardType="numeric" onChangeText={(v) => setComboStock((cur) => ({ ...cur, [comboKey(c)]: v.replace(/\D/g, '') }))} />
                  </View>
                </View>
              ))}
            </View>
          )}
        </Card>

        {error && <Card tone="alert"><Text style={{ color: t.alert, fontWeight: '600' }}>{error}</Text></Card>}
      </ScrollView>

      <StickyBar>
        <Button title="Create product and get code" busy={submitting} disabled={!ready} onPress={handleCreateProduct} />
        {!ready && <Text style={{ color: t.muted, textAlign: 'center', marginTop: 8, fontSize: 13 }}>{missing} to continue</Text>}
      </StickyBar>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { padding: 20, paddingTop: 8, paddingBottom: 28 },
  title: { fontSize: 28, fontWeight: '800', marginBottom: 6 },
  body: { fontSize: 15, lineHeight: 22, marginBottom: 18 },
  optRow: { flexDirection: 'row', gap: 10 },
  comboRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10 },
  photoRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  photo: { width: 84, height: 84, borderRadius: 14 },
  cover: { position: 'absolute', left: 6, bottom: 6, borderRadius: 6, paddingHorizontal: 5, paddingVertical: 2 },
  photoX: { position: 'absolute', top: 4, right: 4, backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: 14, width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  tick: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center' },
});
