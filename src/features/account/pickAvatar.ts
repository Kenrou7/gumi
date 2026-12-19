import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { AvatarError } from './avatarErrors';
import { AVATAR_JPEG_QUALITY, AVATAR_SIZE_PX, centerSquare } from './avatarLogic';

/**
 * Lets the person pick a photo, crops the center square and shrinks it to a small JPEG.
 * Resolves to null when they cancel. The size cap lives here: the stored file is ~40 KB
 * whatever the original was.
 */
export async function pickSquareAvatar(): Promise<ArrayBuffer | null> {
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  const asset = picked.canceled ? undefined : picked.assets[0];
  if (!asset) return null;

  try {
    return await shrinkToSquareJpeg(asset);
  } catch (cause) {
    // Decoding or cropping failed: the file itself is the problem, not the upload.
    throw new AvatarError('unreadable', cause instanceof Error ? cause.message : String(cause));
  }
}

async function shrinkToSquareJpeg(asset: ImagePicker.ImagePickerAsset): Promise<ArrayBuffer> {
  // The picker's width/height can disagree with the decoded image (EXIF rotation, odd
  // encoders), and a crop outside the real bounds fails: measure the decoded image instead.
  const decoded = await ImageManipulator.manipulate(asset.uri).renderAsync();
  const { width, height } = decoded;
  const rendered = await ImageManipulator.manipulate(decoded)
    .crop(centerSquare(width, height))
    .resize({ width: AVATAR_SIZE_PX })
    .renderAsync();
  const saved = await rendered.saveAsync({
    format: SaveFormat.JPEG,
    compress: AVATAR_JPEG_QUALITY,
  });
  return (await fetch(saved.uri)).arrayBuffer();
}
