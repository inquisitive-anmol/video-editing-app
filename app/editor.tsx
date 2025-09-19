import React from 'react';
import { View, Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import VideoEditorScreen from '@/components/VideoEditorScreen';

// type Params = { uri?: string };

export default function Editor() {
//   const params = useLocalSearchParams<Params>();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      {/* <Text>Editor Screen</Text>
      <Text>Video URI: {params.uri ?? 'none'}</Text> */}
<VideoEditorScreen />
    </View>
  );
}
