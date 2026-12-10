// AsyncStorage adalah modul native; di Jest dipakai tiruan resmi dari paketnya.
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);
