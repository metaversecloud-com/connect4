import { DroppedAsset, initializeDroppedAssetDataObject, World } from "../index.js";
import { Credentials, WorldDataObjectType } from "../../types/index.js";

export const getDroppedAssetDataObject = async (credentials: Credentials, isKeyAsset: boolean) => {
  try {
    let { assetId, sceneDropId, urlSlug } = credentials;
    let keyAsset,
      keyAssetId = assetId;

    if (!sceneDropId) throw new Error("sceneDropId is required.");

    const world = World.create(urlSlug, { credentials });
    await world.fetchDataObject();
    const dataObject = world.dataObject as WorldDataObjectType;

    if (!isKeyAsset) {
      if (dataObject?.[sceneDropId]?.keyAssetId) {
        // get keyAssetId from world data object if available
        keyAssetId = dataObject[sceneDropId].keyAssetId;
      } else {
        // find key asset by sceneDropId and unique name
        const droppedAssets = await world.fetchDroppedAssetsBySceneDropId({ sceneDropId, uniqueName: "reset" });
        keyAsset = droppedAssets[0];
        if (!keyAsset) throw new Error("No key asset with the unique name 'reset' found.");
        keyAssetId = keyAsset?.id;
      }
    }

    // store keyAssetId by sceneDropId in World data object so that it can be accessed by any clickable asset
    if (!dataObject || Object.keys(dataObject).length === 0) {
      await world.setDataObject({ [sceneDropId]: { keyAssetId } });
    } else if (!dataObject[sceneDropId]) {
      await world.updateDataObject({ [sceneDropId]: { keyAssetId } });
    }

    if (!keyAsset?.id) {
      keyAsset = await DroppedAsset.get(keyAssetId, urlSlug, {
        credentials: { ...credentials, assetId: keyAssetId },
      });
    }

    const wasDataObjectInitialized = await initializeDroppedAssetDataObject(keyAsset, sceneDropId);

    return { keyAsset, wasDataObjectInitialized };
  } catch (error) {
    // Rethrow: returning the error made callers read keyAsset.dataObject from undefined (TypeError).
    // The calling controller's errorHandler logs it once and answers the request.
    throw error;
  }
};
