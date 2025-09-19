import { Text, View, Pressable } from "react-native";
import { useRouter } from 'expo-router';

export default function Index() {
  const router = useRouter();
  // const demoUri = 'file:///.../my-video.mp4';
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Text>Home (Index)</Text>
      <Pressable onPress={() => router.push({ pathname: '/editor' })}>
        <Text style={{
          marginTop: 20,
          borderWidth: 2,
          borderColor: "red",
          borderRadius: 10,
          padding: 6
        }}>Open Editor</Text>
      </Pressable>
    </View>
  );
}
