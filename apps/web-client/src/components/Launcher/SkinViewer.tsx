import React, { useEffect, useRef } from 'react';
import * as skinview3d from 'skinview3d';
const invoke = async <T,>(_cmd: string, _args?: Record<string, unknown>): Promise<T | null> => {
  return null;
};

interface SkinViewerProps {
  username: string;
  uuid?: string;
  capeUrl?: string;
  style?: React.CSSProperties;
}

export const SkinViewer: React.FC<Readonly<SkinViewerProps>> = ({
  username,
  uuid,
  capeUrl,
  style,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewerRef = useRef<skinview3d.SkinViewer | null>(null);

  // 1. Initialize viewer (only when skin/canvas changes)
  useEffect(() => {
    if (!canvasRef.current) return;

    let isSubscribed = true;
    let skinViewer: skinview3d.SkinViewer | null = null;

    const initViewer = async () => {
      // Resolve skin URL from mc-heads using uuid or username
      // Offline UUID or generic guest accounts don't have valid online skins, fallback to Steve/Alex by mc-heads
      const identifier = uuid && uuid !== '00000000-0000-0000-0000-000000000000' ? uuid : username;
      const skinUrl = `https://mc-heads.net/skin/${identifier}`;

      if (!isSubscribed) return;

      console.log('Initializing SkinViewer for identifier:', identifier, 'url:', skinUrl);

      try {
        skinViewer = new skinview3d.SkinViewer({
          canvas: canvasRef.current!,
          width: Math.max(canvasRef.current!.clientWidth || 220, 180),
          height: Math.max(canvasRef.current!.clientHeight || 300, 220),
          skin: skinUrl,
        });

        // Lighting configuration
        skinViewer.globalLight.intensity = 2.0;
        skinViewer.cameraLight.intensity = 2.0;

        // Walking animation
        const idleAnimation = new skinview3d.IdleAnimation();
        idleAnimation.speed = 0.5;
        skinViewer.animation = idleAnimation;

        // Auto rotation
        skinViewer.autoRotate = true;
        skinViewer.autoRotateSpeed = 0.7;

        // Adjust camera placement
        skinViewer.camera.position.set(0, 10, 55);
        skinViewer.zoom = 0.82;

        // Disable zoom interaction to prevent user breaking the layout
        if (skinViewer.controls) {
          skinViewer.controls.enableZoom = false;
        }

        viewerRef.current = skinViewer;

        // Initial cape load if present
        if (capeUrl) {
          void updateCape(skinViewer, capeUrl);
        }
      } catch (err) {
        console.error('Failed to initialize skinview3d:', err);
      }
    };

    const updateCape = async (viewer: skinview3d.SkinViewer, url: string) => {
      let resolved: string | null = url;
      if (url?.startsWith('http')) {
        try {
          resolved = await invoke<string>('fetch_image_base64', { url });
        } catch (err) {
          console.error('Failed to proxy initial cape:', err);
          return;
        }
      }
      if (isSubscribed && viewer && resolved) {
        viewer.loadCape(resolved);
      }
    };

    initViewer();

    // Resize handler (handles both viewport and container-query reflows)
    const handleResize = () => {
      if (skinViewer && canvasRef.current) {
        const nextWidth = canvasRef.current.clientWidth;
        const nextHeight = canvasRef.current.clientHeight;
        if (nextWidth > 0 && nextHeight > 0) {
          skinViewer.width = nextWidth;
          skinViewer.height = nextHeight;
        }
      }
    };
    window.addEventListener('resize', handleResize);
    const resizeObserver =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(handleResize);
    if (resizeObserver && canvasRef.current) {
      resizeObserver.observe(canvasRef.current);
    }

    return () => {
      isSubscribed = false;
      window.removeEventListener('resize', handleResize);
      resizeObserver?.disconnect();
      const sv = skinViewer as unknown as { dispose?: () => void } | null;
      if (sv && typeof sv.dispose === 'function') {
        try {
          sv.dispose();
        } catch {
          // ignore dispose error
        }
      }
      viewerRef.current = null;
    };
  }, [username, uuid, capeUrl]);

  // 2. Load / Update Cape dynamically when capeUrl changes (no re-creation of viewer)
  useEffect(() => {
    let isSubscribed = true;

    const updateCapeDynamically = async () => {
      const viewer = viewerRef.current;
      if (!viewer) return;

      let resolvedCapeUrl: string | null | undefined = capeUrl;
      if (capeUrl?.startsWith('http')) {
        try {
          resolvedCapeUrl =
            (await invoke<string>('fetch_image_base64', { url: capeUrl })) ?? undefined;
        } catch (err) {
          console.error('Failed to proxy cape image through backend:', err);
          resolvedCapeUrl = undefined;
        }
      }

      if (!isSubscribed) return;

      try {
        console.log('Loading cape dynamically, length:', resolvedCapeUrl?.length ?? 0);
        if (resolvedCapeUrl) {
          viewer.loadCape(resolvedCapeUrl);
        } else {
          viewer.loadCape(null);
        }
      } catch (err) {
        console.error('Failed to load cape in viewer:', err);
      }
    };

    updateCapeDynamically();

    return () => {
      isSubscribed = false;
    };
  }, [capeUrl]);

  return (
    <div style={{ width: '100%', height: '100%', minHeight: 220, position: 'relative', ...style }}>
      <canvas
        ref={canvasRef}
        aria-label={`Vista 3D interactiva de la skin de ${username}`}
        className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
          cursor: 'grab',
        }}
      />
    </div>
  );
};
