import { CameraView } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { vars } from 'nativewind';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CANCEL_SIGN } from '@/components/BarButton';
import { FeedButton } from '@/components/FeedButton';
import { scanFrame } from '@/components/scanFrame';
import { useScanner } from '@/components/ScannerContext';
import { CHOSEN_SIGN, TORCH_OFF, TORCH_ON } from '@/components/signs';
import { Text } from '@/components/Text';

import TOKENS from '../design-tokens';
import { variables } from '../design-variables';

/** How long *Barcode found* stands before the page closes, so the read is seen. */
const FOUND_MS = 600;

/** The dark appearance's tokens, whatever the phone's: the page always stands over a camera feed. */
const OVER_CAMERA = vars(variables(TOKENS.dark));

/** The scanner page: the camera, full-screen, reading a product's barcode (ADR 0017). */
export default function Scanner() {
  const scanner = useScanner();
  const read = useRef(false);
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [found, setFound] = useState(false);
  const [torch, setTorch] = useState(false);
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const frame = scanFrame(window.width, window.height);
  // Left by the way back, the scan ends with nothing; after a read, this changes nothing. Left
  // while Barcode found shows, the close timer goes with the page; a phone unmounts it only after
  // the pop's animation, so a Close at the last moment may still let it fire (#338).
  useEffect(
    () => () => {
      clearTimeout(closing.current);
      scanner.settle();
    },
    [scanner],
  );
  const onRead = ({ data }: { data: string }) => {
    // A read already on its way when the first landed is let go.
    if (read.current) return;
    read.current = true;
    scanner.settle(data);
    setFound(true);
    // DESIGN.md: a barcode read confirms with the success haptic; nothing else on the page does.
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    AccessibilityInfo.announceForAccessibility('Barcode found');
    closing.current = setTimeout(() => router.back(), FOUND_MS);
  };
  return (
    <View style={OVER_CAMERA} className="flex-1 bg-ground">
      <StatusBar style="light" />
      <CameraView
        accessible
        accessibilityLabel="Camera. Point it at the barcode"
        // NativeWind's classes do not reach CameraView: its size is a style of its own.
        style={StyleSheet.absoluteFill}
        // The torch is the phone's: only a phone shows it lit (the emulator's camera has none).
        enableTorch={torch}
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
        // Once found, the camera reads no more.
        onBarcodeScanned={found ? undefined : onRead}
      />
      {/* The feed dimmed around the clear frame, in four pieces. */}
      <View pointerEvents="none" className="absolute inset-0">
        <View className="bg-ground/60" style={{ height: frame.top }} />
        <View className="flex-row" style={{ height: frame.height }}>
          <View className="flex-1 bg-ground/60" />
          <View style={{ width: frame.width }} />
          <View className="flex-1 bg-ground/60" />
        </View>
        <View className="flex-1 bg-ground/60" />
      </View>
      <View
        pointerEvents="none"
        className="absolute inset-x-0 items-center"
        style={{ top: frame.top }}
      >
        <View
          className={`items-center justify-center rounded-2xl border-4 ${found ? 'border-accent' : 'border-ink'}`}
          style={{ width: frame.width, height: frame.height }}
        >
          {found ? (
            <View className="h-14 w-14 items-center justify-center rounded-full bg-accent">
              <SymbolView name={CHOSEN_SIGN} size={28} tintColor={TOKENS.dark['on-accent']} />
            </View>
          ) : null}
        </View>
        <Text className="mt-grid-2 font-language text-body text-ink">
          {found ? 'Barcode found' : 'Point the camera at the barcode'}
        </Text>
      </View>
      {/* The top bar: the way out at the leading edge, the title, the torch at the trailing one. */}
      <View
        className="absolute inset-x-0 flex-row items-center justify-between px-page"
        style={{ top: insets.top }}
      >
        <FeedButton
          label="Close"
          sign={CANCEL_SIGN}
          // Leaving ends the scan with nothing (the effect above).
          onPress={() => router.back()}
        />
        <Text accessibilityRole="header" className="font-language-bold text-body text-ink">
          Scan barcode
        </Text>
        <FeedButton
          label="Torch"
          sign={torch ? TORCH_ON : TORCH_OFF}
          selected={torch}
          onPress={() => setTorch(!torch)}
        />
      </View>
    </View>
  );
}
