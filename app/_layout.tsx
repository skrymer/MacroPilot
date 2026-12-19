// One face at a time, from the per-face entry point: the package root ships every weight.
import { B612_400Regular } from '@expo-google-fonts/b612/400Regular';
import { B612_400Regular_Italic } from '@expo-google-fonts/b612/400Regular_Italic';
import { B612_700Bold } from '@expo-google-fonts/b612/700Bold';
import { useFonts } from 'expo-font';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { openDatabaseAsync } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { LogBox, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';

import { AskProvider } from '@/components/AskContext';
import { useFormPresentation } from '@/components/FormHeader';
import { LoggedProvider } from '@/components/LoggedContext';
import { usePagePresentation } from '@/components/PageStack';
import { SystemAsk } from '@/components/SystemAsk';
import { CameraScanner } from '@/device/CameraScanner';
import { OpenFoodFactsLookup } from '@/device/OpenFoodFactsLookup';
import { ProductLookupProvider } from '@/device/ProductLookupContext';
import { ScannerProvider } from '@/device/ScannerContext';
import { ClockProvider } from '@/lifecycle/ClockContext';
import { SystemClock } from '@/lifecycle/SystemClock';
import { ChangedCardStoreProvider } from '@/storage/ChangedCardStoreContext';
import { EntryStoreProvider } from '@/storage/EntryStoreContext';
import { FoodStoreProvider } from '@/storage/FoodStoreContext';
import { RecipeStoreProvider } from '@/storage/RecipeStoreContext';
import { SqliteRecipeStore } from '@/storage/SqliteRecipeStore';
import { GoalStoreProvider } from '@/storage/GoalStoreContext';
import { LazyDatabase } from '@/storage/LazyDatabase';
import { ProfileStoreProvider } from '@/storage/ProfileStoreContext';
import { ReviewingStoreProvider } from '@/storage/ReviewingStoreContext';
import { ReviewStoreProvider } from '@/storage/ReviewStoreContext';
import { SerialDatabase } from '@/storage/SerialDatabase';
import { SqliteChangedCardStore } from '@/storage/SqliteChangedCardStore';
import { SqliteEntryStore } from '@/storage/SqliteEntryStore';
import { SqliteFoodStore } from '@/storage/SqliteFoodStore';
import { SqliteGoalStore } from '@/storage/SqliteGoalStore';
import { SqliteProfileStore } from '@/storage/SqliteProfileStore';
import { SqliteReviewingStore } from '@/storage/SqliteReviewingStore';
import { SqliteReviewStore } from '@/storage/SqliteReviewStore';
import { SqliteTagStore } from '@/storage/SqliteTagStore';
import { SqliteWeighInStore } from '@/storage/SqliteWeighInStore';
import { TagStoreProvider } from '@/storage/TagStoreContext';
import { WeighInStoreProvider } from '@/storage/WeighInStoreContext';

import '../global.css';

// NativeWind's runtime registers ImageBackground as it loads, which React Native warns of on every
// launch; its toast lies over the foot of a form. Not ours to fix, so this one message alone is let go.
LogBox.ignoreLogs(['ImageBackground is deprecated']);

const clock = new SystemClock();
const database = new SerialDatabase(new LazyDatabase(() => openDatabaseAsync('macropilot.db')));
const foodStore = new SqliteFoodStore(database);
const recipeStore = new SqliteRecipeStore(database);
const entryStore = new SqliteEntryStore(database);
const profileStore = new SqliteProfileStore(database);
const weighInStore = new SqliteWeighInStore(database);
const reviewStore = new SqliteReviewStore(database);
const goalStore = new SqliteGoalStore(database);
const reviewingStore = new SqliteReviewingStore(database);
const changedCardStore = new SqliteChangedCardStore(database);
const tagStore = new SqliteTagStore(database);
const ask = new SystemAsk();
const scanner = new CameraScanner();
const products = new OpenFoodFactsLookup();

/**
 * What a release build sends to Today: the design page, a prototype under `app/prototype/`, the
 * seed link's test data and the scanned link's barcode, which only a development build opens, and a
 * link that matches no page.
 */
const TODAY_IN_RELEASE = /^(design|prototype|seed|scanned|\+not-found)(\/|$)/;

/**
 * Stands in a release build for a page `TODAY_IN_RELEASE` matches. It goes back to the Today already
 * open, where `Redirect` and `Stack.Protected` would each stack another over it, and opens Today when
 * none is, as on a cold start from a link.
 */
function BackToToday() {
  const router = useRouter();
  useFocusEffect(() => router.dismissTo('/'));
  return null;
}

export default function RootLayout() {
  const [loaded, failed] = useFonts({ B612_400Regular, B612_400Regular_Italic, B612_700Bold });
  const form = useFormPresentation();
  const page = usePagePresentation();
  // Text measured in the system's face and then drawn in its own is clipped, and stays so. Faces that
  // fail to load leave the system's.
  if (!loaded && !failed) return null;
  const tree = (
    <ClockProvider clock={clock}>
      <FoodStoreProvider store={foodStore}>
        <EntryStoreProvider store={entryStore}>
          <ProfileStoreProvider store={profileStore}>
            <WeighInStoreProvider store={weighInStore}>
              <ReviewStoreProvider store={reviewStore}>
                <GoalStoreProvider store={goalStore}>
                  <ReviewingStoreProvider store={reviewingStore}>
                    <ChangedCardStoreProvider store={changedCardStore}>
                      <AskProvider ask={ask}>
                        <ScannerProvider scanner={scanner}>
                          <ProductLookupProvider products={products}>
                            <LoggedProvider>
                              {/* Gestures are seen only under this root, the swipe on a row and the list's scroll as one. */}
                              <GestureHandlerRootView style={{ flex: 1 }}>
                                {/* The keyboard as the platform measures it, for a form's avoiding view. */}
                                <KeyboardProvider>
                                  <TagStoreProvider store={tagStore}>
                                    <View className="flex-1 bg-ground">
                                      <StatusBar style="auto" />
                                      <Stack
                                        screenOptions={{
                                          headerShown: false,
                                          contentStyle: { backgroundColor: 'transparent' },
                                        }}
                                        screenLayout={({ route, children }) =>
                                          !__DEV__ && TODAY_IN_RELEASE.test(route.name) ? (
                                            <BackToToday />
                                          ) : (
                                            children
                                          )
                                        }
                                      >
                                        {/* DESIGN.md, Forms: every form is iOS's page sheet and Android's page
                                rising over the last (the user's word, 26 November 2026). */}
                                        <Stack.Screen name="add-food" options={form} />
                                        {/* A form over Add food, as Add ingredient is over New recipe (the
                                user's word, 19 December 2026, #560). */}
                                        <Stack.Screen name="common-foods" options={form} />
                                        <Stack.Screen name="correct-entry" options={form} />
                                        <Stack.Screen name="edit-food" options={form} />
                                        <Stack.Screen name="add-recipe" options={form} />
                                        <Stack.Screen name="add-ingredient" options={form} />
                                        <Stack.Screen name="ingredient-grams" options={form} />
                                        <Stack.Screen name="weigh-recipe" options={form} />
                                        <Stack.Screen name="finish-recipe" options={form} />
                                        {/* As the recipe prototype presented it, judged 7 December 2026
                                (DESIGN.md, *A weighed Recipe's page*). */}
                                        <Stack.Screen name="recipe" options={form} />
                                        <Stack.Screen name="log-food" options={form} />
                                        <Stack.Screen name="log-estimate" options={form} />
                                        <Stack.Screen name="details" options={form} />
                                        <Stack.Screen name="log-weight" options={form} />
                                        <Stack.Screen name="goal" options={form} />
                                        <Stack.Screen name="rename-tag" options={form} />
                                        {/* DESIGN.md, Navigation: Log is a sheet presented as a form is. */}
                                        <Stack.Screen name="log" options={form} />
                                        {/* The scanner page fills the screen over Add food's sheet: the
                                user's word on the iPhone, 5 December 2026 ("Full screen"), #323. */}
                                        <Stack.Screen
                                          name="scanner"
                                          options={{ presentation: 'fullScreenModal' }}
                                        />
                                        {/* DESIGN.md, Pages: the design page stands under the system's header,
                                as a tab's page does. */}
                                        <Stack.Screen
                                          name="design"
                                          options={{ ...page, title: 'Trim' }}
                                        />
                                      </Stack>
                                    </View>
                                  </TagStoreProvider>
                                </KeyboardProvider>
                              </GestureHandlerRootView>
                            </LoggedProvider>
                          </ProductLookupProvider>
                        </ScannerProvider>
                      </AskProvider>
                    </ChangedCardStoreProvider>
                  </ReviewingStoreProvider>
                </GoalStoreProvider>
              </ReviewStoreProvider>
            </WeighInStoreProvider>
          </ProfileStoreProvider>
        </EntryStoreProvider>
      </FoodStoreProvider>
    </ClockProvider>
  );
  // Over the same database as the foods its Ingredients are of.
  return <RecipeStoreProvider store={recipeStore}>{tree}</RecipeStoreProvider>;
}
