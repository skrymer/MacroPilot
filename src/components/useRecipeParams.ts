import { useLocalSearchParams } from 'expo-router';

/** The Recipe a page of it is for: its name as typed, and its id once it is kept. */
export const useRecipeParams = () => useLocalSearchParams<{ name?: string; recipe?: string }>();
