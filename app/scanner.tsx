import { CameraView } from 'expo-camera';
import { View } from 'react-native';

import { useScanner } from '@/components/ScannerContext';
import { Text } from '@/components/Text';

/** The scanner page: the camera, full-screen, reading a product's barcode (ADR 0017). */
export default function Scanner() {
  const scanner = useScanner();
  return (
    <View className="flex-1">
      <CameraView
        accessible
        accessibilityLabel="Camera. Point it at the barcode"
        className="flex-1"
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
        onBarcodeScanned={({ data }) => scanner.settle(data)}
      />
      <Text className="font-language text-body">Point the camera at the barcode</Text>
    </View>
  );
}
