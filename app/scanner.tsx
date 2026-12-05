import { View } from 'react-native';

import { Text } from '@/components/Text';

/** The scanner page: the camera, full-screen, reading a product's barcode (ADR 0017). */
export default function Scanner() {
  return (
    <View>
      <Text className="font-language text-body">Point the camera at the barcode</Text>
    </View>
  );
}
