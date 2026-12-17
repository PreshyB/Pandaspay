import * as ImagePicker from 'expo-image-picker';

export interface PickedPhoto {
  uri: string;
  mimeType?: string;
}

/** Opens the phone's photo library (or camera). Photos are compressed on the way in so uploads stay quick on mobile data. */
export async function pickPhotos(limit: number, source: 'library' | 'camera' = 'library'): Promise<PickedPhoto[]> {
  if (limit <= 0) return [];
  const perm =
    source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error('Allow photo access in your phone settings to add pictures.');
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7 };
  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync({ ...options, allowsMultipleSelection: true, selectionLimit: limit });
  if (result.canceled) return [];
  return result.assets.slice(0, limit).map((a) => ({ uri: a.uri, mimeType: a.mimeType }));
}
