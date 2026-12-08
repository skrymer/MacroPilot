import { useLocalSearchParams } from 'expo-router';

/**
 * The Recipe a page of it is for: its name as typed, and its id once it is kept; and an Ingredient's
 * grams, when one already in it is opened to be changed.
 */
export const useRecipeParams = () =>
  useLocalSearchParams<{ name?: string; recipe?: string; grams?: string }>();
