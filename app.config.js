// Se combina con app.json (que conserva tu projectId/owner de EAS). Aquí solo se añaden plugins que faltan.
module.exports = ({ config }) => {
  const plugins = config.plugins ?? [];
  const tiene = (nombre) => plugins.some((p) => (Array.isArray(p) ? p[0] : p) === nombre);
  const extra = [];
  if (!tiene('expo-image-picker')) {
    extra.push([
      'expo-image-picker',
      {
        photosPermission: "Sweet Mila's necesita acceder a tus fotos para adjuntar referencias a los encargos.",
        cameraPermission: "Sweet Mila's necesita la cámara para tomar fotos de referencia de los encargos.",
        microphonePermission: false,
      },
    ]);
  }
  return { ...config, name: "Sweet Mila's", plugins: [...plugins, ...extra] };
};
