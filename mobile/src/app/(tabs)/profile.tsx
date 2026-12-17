import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { Button, Card, Message, Screen, Skeleton, T, styles } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { space, useColors } from '../../lib/theme';
import type { Me } from '../../lib/types';
import { useLoad } from '../../lib/useLoad';

export default function ProfileScreen() {
  const { call, signOut } = useAuth();
  const c = useColors();
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const { data, error, refreshing, refresh, reload } = useLoad(() => call<Me>('/auth/me'));

  async function changePhoto() {
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.4, base64: true,
    });
    const asset = picked.assets?.[0];
    if (picked.canceled || !asset?.base64) return;
    setBusy(true);
    setUploadError('');
    try {
      await call('/auth/me/avatar', 'POST', {
        mimeType: asset.mimeType === 'image/png' ? 'image/png' : 'image/jpeg',
        base64: asset.base64,
      });
      await reload();
    } catch (e) {
      setUploadError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title="Profile" refreshing={refreshing} onRefresh={refresh}>
      {error && !data ? <Message text={error} onRetry={refresh} /> : !data ? <Skeleton rows={2} /> : (
        <>
          <Card style={{ alignItems: 'center', paddingVertical: space.l }}>
            <Pressable onPress={changePhoto} accessibilityLabel="Change profile photo">
              {data.avatar_url ? (
                <Image source={{ uri: data.avatar_url }} style={{ width: 96, height: 96, borderRadius: 48 }} />
              ) : (
                <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: c.brand, alignItems: 'center', justifyContent: 'center' }}>
                  <T style={{ color: '#fff', fontSize: 36, fontWeight: '800' }}>{data.name.charAt(0).toUpperCase()}</T>
                </View>
              )}
            </Pressable>
            <T style={{ fontSize: 22, fontWeight: '800' }}>{data.name}</T>
            <T muted>{data.email}</T>
          </Card>
          <Card>
            <View style={styles.row}><T muted>Role</T><T style={{ textTransform: 'capitalize' }}>{data.role}</T></View>
            <View style={styles.row}><T muted>Weekly target</T><T>{data.weekly_target_hours} h</T></View>
          </Card>
          {uploadError ? <T style={{ color: c.bad }}>{uploadError}</T> : null}
          <Button outline label="Change photo" busy={busy} onPress={changePhoto} />
        </>
      )}
      <Button label="Sign out" onPress={() => void signOut()} />
    </Screen>
  );
}
