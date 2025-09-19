import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Button,
  StyleSheet,
  Platform,
  TextInput,
  TouchableOpacity,
  PanResponder,
  Animated,
  FlatList,
  Alert,
  LayoutChangeEvent,
  Image,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Video, AVPlaybackStatus, ResizeMode } from "expo-av";

// Helper ID
const makeId = () => Math.random().toString(36).slice(2, 9);

// Types
type OverlayType = "text" | "image" | "video";

type NormalizedRect = {
  x: number; // 0..1 (left)
  y: number; // 0..1 (top)
  width?: number; // 0..1
  height?: number; // 0..1
};

export type Overlay = NormalizedRect & {
  id: string;
  type: OverlayType;
  content: string | number; // remote uri string or require(...) number
  start_time: number; // seconds
  end_time: number; // seconds
};

type VideoFile = {
  uri: string | number; // string uri or require(...) number
  duration: number; // seconds
};

type ContainerLayout = {
  width: number;
  height: number;
};

type Props = {
  backendUploadUrl?: string;
};

export const VideoEditorScreen: React.FC<Props> = ({ backendUploadUrl = "https://example.com/upload" }) => {
  const [video, setVideo] = useState<VideoFile | null>(null);
  const [overlays, setOverlays] = useState<Overlay[]>([]);
  const [containerLayout, setContainerLayout] = useState<ContainerLayout | null>(null);
  const [currentTime, setCurrentTime] = useState<number>(0);

  const videoRef = useRef<Video | null>(null);

  // pick video from device
  const pickVideo = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "videos",
      quality: 1,
    });
    if (!res.canceled && res.assets && res.assets.length > 0) {
      const asset = res.assets[0];
      setVideo({
        uri: asset.uri,
        duration: asset.duration ?? 0,
      });
      setOverlays([]); // reset overlays when new video chosen
    }
  };

  // Add overlays
  const addTextOverlay = () => {
    setOverlays((s) => [
      ...s,
      {
        id: makeId(),
        type: "text",
        content: "Hello!",
        x: 0.1,
        y: 0.1,
        width: 0.4,
        height: 0.12,
        start_time: 0,
        end_time: 5,
      } as Overlay,
    ]);
  };

  const addImageOverlay = (img: string | number) => {
    setOverlays((s) => [
      ...s,
      {
        id: makeId(),
        type: "image",
        content: img,
        x: 0.5,
        y: 0.2,
        width: 0.3,
        height: 0.2,
        start_time: 0,
        end_time: 8,
      } as Overlay,
    ]);
  };

  const addVideoOverlay = (clip: string | number) => {
    setOverlays((s) => [
      ...s,
      {
        id: makeId(),
        type: "video",
        content: clip,
        x: 0.2,
        y: 0.6,
        width: 0.4,
        height: 0.25,
        start_time: 1,
        end_time: 6,
      } as Overlay,
    ]);
  };

  const updateOverlay = (id: string, patch: Partial<Overlay>) => {
    setOverlays((prev) => prev.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  };

  const onContainerLayout = (ev: LayoutChangeEvent) => {
    const { width, height } = ev.nativeEvent.layout;
    setContainerLayout({ width, height });
  };

  const onPlaybackStatusUpdate = (status: AVPlaybackStatus) => {
    if (!status || !(status as any).isLoaded) return;
    // @ts-ignore - positionMillis and durationMillis exist at runtime when loaded
    const s = status as any;
    setCurrentTime((s.positionMillis ?? 0) / 1000);
    if (video && video.duration === 0 && s.durationMillis) {
      setVideo((v) => (v ? { ...v, duration: s.durationMillis / 1000 } : v));
    }
  };

  const submitToBackend = async () => {
    if (!video) {
      Alert.alert("Pick a video first");
      return;
    }

    const metadata = {
      duration: video.duration || currentTime,
      overlays,
    };

    try {
      // If video.uri is a require(...) number (local bundled asset), we can't upload the raw bundle.
      // For simplicity here we only support file:// or remote URIs for upload.
      const uri = typeof video.uri === "number" ? null : (video.uri as string);
      if (!uri) {
        Alert.alert("Bundled asset cannot be uploaded directly. Use device video or remote URL.");
        return;
      }

      const filename = uri.split("/").pop() || "upload.mp4";
      const ext = filename.split(".").pop()?.toLowerCase() ?? "mp4";
      const mimeType = ext === "mp4" || ext === "mov" ? `video/${ext}` : "application/octet-stream";

      const form = new FormData();
      form.append("video", {
        uri: Platform.OS === "android" ? uri : uri.replace("file://", ""),
        name: filename,
        // @ts-ignore fetch FormData file object
        type: mimeType,
      } as any);

      form.append("metadata", JSON.stringify(metadata));

      const res = await fetch(backendUploadUrl, {
        method: "POST",
        headers: {
          Accept: "application/json",
        },
        body: form as any,
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error("Upload failed: " + text);
      }

      Alert.alert("Upload successful");
    } catch (err: any) {
      console.error(err);
      Alert.alert("Upload error", err.message || String(err));
    }
  };

  const renderOverlays = () => {
    if (!containerLayout) return null;
    return overlays.map((ov) => (
      <OverlayPreview
        key={ov.id}
        overlay={ov}
        container={containerLayout}
        visible={currentTime >= ov.start_time && currentTime <= ov.end_time}
        onMove={(newNorm) => updateOverlay(ov.id, newNorm)}
        onUpdate={(patch) => updateOverlay(ov.id, patch)}
      />
    ));
  };

  // Sample local assets: adapt the paths if you include them in your project
  const sampleImage = require("../assets/overlays/img/imgOverlay.png") as number;
  const sampleClip1 = require("../assets/overlays/vid/vidOverlay1.mp4") as number;
  const sampleClip2 = require("../assets/overlays/vid/vidOverlay2.mp4") as number;

  return (
    <View style={styles.screen}>
      <View style={styles.controlsRow}>
        <Button title="Pick Video" onPress={pickVideo} />
        <Button title="Add Text" onPress={addTextOverlay} />
        <Button title="Add Sample Image" onPress={() => addImageOverlay(sampleImage)} />
        <Button title="Add Sample Clip 1" onPress={() => addVideoOverlay(sampleClip1)} />
        <Button title="Add Sample Clip 2" onPress={() => addVideoOverlay(sampleClip2)} />
      </View>

      <View style={styles.videoContainerWrap}>
        <View onLayout={onContainerLayout} style={styles.videoContainer}>
          {video ? (
            <>
              <Video
                ref={(r) => { videoRef.current = r; }}
                source={typeof video.uri === "string" ? { uri: video.uri } : (video.uri as number)}
                style={styles.video}
                resizeMode={ResizeMode.CONTAIN}
                shouldPlay={false}
                useNativeControls
                onPlaybackStatusUpdate={onPlaybackStatusUpdate}
              />

              <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
                {containerLayout ? renderOverlays() : null}
              </View>
            </>
          ) : (
            <View style={styles.placeholder}>
              <Text>No video selected — pick one to start</Text>
            </View>
          )}
        </View>
      </View>

      <View style={styles.metaList}>
        <Text style={{ fontWeight: "bold", color: "#fff" }}>Overlays</Text>
        <FlatList
          data={overlays}
          keyExtractor={(i) => i.id}
          renderItem={({ item }) => (
            <OverlayEditorRow overlay={item} onUpdate={(p) => updateOverlay(item.id, p)} onDelete={() => setOverlays((s) => s.filter((x) => x.id !== item.id))} />
          )}
        />
      </View>

      <View style={styles.footer}>
        <Text style={{ color: "#fff" }}>Current time: {currentTime.toFixed(2)}s</Text>
        <Button title="Submit (upload + metadata)" onPress={submitToBackend} />
      </View>
    </View>
  );
};

// OverlayPreview component
type OverlayPreviewProps = {
  overlay: Overlay;
  container: ContainerLayout;
  visible: boolean;
  onMove: (norm: { x: number; y: number }) => void;
  onUpdate: (patch: Partial<Overlay>) => void;
};

const OverlayPreview: React.FC<OverlayPreviewProps> = ({ overlay, container, visible, onMove }) => {
  const startX = overlay.x * container.width;
  const startY = overlay.y * container.height;
  const widthPx = (overlay.width ?? 0.2) * container.width;
  const heightPx = (overlay.height ?? 0.1) * container.height;

  const pan = useRef(new Animated.ValueXY({ x: startX, y: startY })).current;
  const lastOffset = useRef({ x: startX, y: startY });

  useEffect(() => {
    pan.setValue({ x: overlay.x * container.width, y: overlay.y * container.height });
    lastOffset.current = { x: overlay.x * container.width, y: overlay.y * container.height };
  }, [overlay.x, overlay.y, container.width, container.height]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        pan.setOffset(lastOffset.current);
        pan.setValue({ x: 0, y: 0 } as any);
      },
      onPanResponderMove: (e, gesture) => {
        Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false })(e, gesture);
      },
      onPanResponderRelease: (e, gesture) => {
        pan.flattenOffset();
        const newXpx = Math.max(0, Math.min(container.width - widthPx, lastOffset.current.x + gesture.dx));
        const newYpx = Math.max(0, Math.min(container.height - heightPx, lastOffset.current.y + gesture.dy));
        lastOffset.current = { x: newXpx, y: newYpx };
        pan.setValue({ x: newXpx, y: newYpx } as any);
        const normX = newXpx / container.width;
        const normY = newYpx / container.height;
        onMove({ x: normX, y: normY });
      },
    })
  ).current;

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[
        {
          position: "absolute",
          left: 0,
          top: 0,
          transform: [{ translateX: pan.x }, { translateY: pan.y }],
          width: widthPx,
          height: heightPx,
          opacity: visible ? 1 : 0.25,
          borderWidth: 1,
          borderColor: "rgba(255,255,255,0.8)",
          justifyContent: "center",
          alignItems: "center",
          padding: 4,
        },
      ]}
    >
      {overlay.type === "text" ? (
        <Text selectable numberOfLines={2} style={{ fontSize: Math.max(12, heightPx * 0.25), color: "white", textAlign: "center" }}>
          {String(overlay.content)}
        </Text>
      ) : overlay.type === "image" ? (
        // content may be require(...) number or uri string
        typeof overlay.content === "number" ? (
          <Image source={overlay.content as number} style={{ width: "100%", height: "100%", resizeMode: "cover" }} />
        ) : (
          <Image source={{ uri: String(overlay.content) }} style={{ width: "100%", height: "100%", resizeMode: "cover" }} />
        )
      ) : (
        <Text style={{ color: "white" }}>Clip</Text>
      )}
    </Animated.View>
  );
};

// OverlayEditorRow
const OverlayEditorRow: React.FC<{ overlay: Overlay; onUpdate: (p: Partial<Overlay>) => void; onDelete: () => void }> = ({ overlay, onUpdate, onDelete }) => {
  return (
    <View style={{ paddingVertical: 6, borderBottomWidth: 1, borderColor: "#eee" }}>
      <Text style={{ fontWeight: "600", color: "#fff" }}>{overlay.type.toUpperCase()} — {overlay.id}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", marginTop: 6 }}>
        <View style={{ width: 120 }}>
          <Text style={{ color: "#fff" }}>Start (s)</Text>
          <TextInput
            value={String(overlay.start_time)}
            onChangeText={(t) => {
              const v = parseFloat(t) || 0;
              onUpdate({ start_time: v });
            }}
            keyboardType="numeric"
            style={{ borderWidth: 1, padding: 6, backgroundColor: "#fff" }}
          />
        </View>
        <View style={{ width: 120, marginLeft: 8 }}>
          <Text style={{ color: "#fff" }}>End (s)</Text>
          <TextInput
            value={String(overlay.end_time)}
            onChangeText={(t) => {
              const v = parseFloat(t) || 0;
              onUpdate({ end_time: v });
            }}
            keyboardType="numeric"
            style={{ borderWidth: 1, padding: 6, backgroundColor: "#fff" }}
          />
        </View>
        <TouchableOpacity onPress={onDelete} style={{ padding: 8, backgroundColor: "#ff6666", borderRadius: 6, marginLeft: 12 }}>
          <Text style={{ color: "#fff" }}>Delete</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 12, backgroundColor: "#111" },
  controlsRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 12 },
  videoContainerWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  videoContainer: { width: "100%", aspectRatio: 16 / 9, backgroundColor: "#222", overflow: "hidden" },
  video: { ...StyleSheet.absoluteFillObject },
  placeholder: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
  metaList: { maxHeight: 200, marginTop: 8 },
  footer: { marginTop: 8, alignItems: "center" },
});

export default VideoEditorScreen;
