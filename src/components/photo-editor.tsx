"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { CameraIcon, ImageIcon, Loader2Icon, Trash2Icon, ZoomInIcon, ZoomOutIcon } from "lucide-react";
import { toast } from "sonner";
import { removeStudentPhoto, saveStudentPhoto } from "@/app/student-photo/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { ActionState } from "@/lib/actions";
import { clampCentre, visibleSide, type Point } from "@/lib/crop";
import { cn } from "@/lib/utils";
import { StudentAvatar } from "./student-avatar";

const FRAME = 240; // px on screen (size-60), fits the smallest phones
const SAVED = 512; // px of the saved square
const MAX_ZOOM = 4;

type Picture = { image: HTMLImageElement; url: string; width: number; height: number };

async function openPicture(file: File): Promise<Picture> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight) throw new Error("empty picture");
    return { image, url, width: image.naturalWidth, height: image.naturalHeight };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}

/** The part inside the frame as a small JPEG. Redrawing also drops hidden details such as where the photo was taken. */
function cut(picture: Picture, centre: Point, zoom: number): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SAVED;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("no canvas"));
  const side = visibleSide(picture, zoom);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, SAVED, SAVED);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(picture.image, centre.x - side / 2, centre.y - side / 2, side, side, 0, 0, SAVED, SAVED);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no picture"))), "image/jpeg", 0.85));
}

/**
 * The student's round photo as a button. Opens a window to add, change or remove it.
 * `className` sets the size of the circle.
 */
export function StudentPhotoButton({
  studentId,
  name,
  photo,
  own = false,
  className,
}: {
  studentId: string;
  name: string;
  photo: string | null;
  /** The student (or parent) is changing their own photo. */
  own?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const label = `${photo ? "Change" : "Add"} ${own ? "my" : `${name}'s`} photo`;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        aria-label={label}
        className={cn(
          "group relative grid size-20 shrink-0 cursor-pointer place-items-center rounded-full outline-none focus-visible:ring-4 focus-visible:ring-ring",
          className,
        )}
      >
        {photo ? (
          <>
            <StudentAvatar name={name} photo={photo} eager className="size-full ring-4 ring-white" />
            <span className="absolute -right-1 -bottom-1 grid size-9 place-items-center rounded-full border-2 border-white bg-primary text-primary-foreground transition-transform group-hover:scale-110 motion-reduce:transition-none">
              <CameraIcon className="size-5" />
            </span>
          </>
        ) : (
          <span className="grid size-full place-content-center justify-items-center gap-0.5 rounded-full border-2 border-dashed border-primary/60 bg-accent text-sm leading-tight font-semibold text-accent-foreground transition-colors group-hover:border-primary">
            <CameraIcon className="size-6" />
            Add photo
          </span>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{own ? "My photo" : `Photo of ${name}`}</DialogTitle>
          <DialogDescription>
            {own ? "Only you and the academy can see this photo." : "Only the academy and this student can see this photo."}
          </DialogDescription>
        </DialogHeader>
        {open ? <Editor studentId={studentId} name={name} photo={photo} onDone={() => setOpen(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function Editor({ studentId, name, photo, onDone }: { studentId: string; name: string; photo: string | null; onDone: () => void }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const drag = useRef<{ x: number; y: number; from: Point } | null>(null);
  const [picture, setPicture] = useState<Picture | null>(null);
  const [zoom, setZoom] = useState(1);
  const [centre, setCentre] = useState<Point>({ x: 0, y: 0 });
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  // Let go of the picture when another one is chosen or the window closes.
  useEffect(() => () => void (picture && URL.revokeObjectURL(picture.url)), [picture]);

  const choose = () => fileInput.current?.click();

  async function onFile(file: File | undefined) {
    if (!file) return;
    try {
      const next = await openPicture(file);
      setPicture(next);
      setZoom(1);
      setCentre({ x: next.width / 2, y: next.height / 2 });
      setError(null);
    } catch {
      setError("This file can't be opened. Please choose a JPG or PNG photo.");
    }
  }

  function send(action: (data: FormData) => Promise<ActionState>, build: (data: FormData) => Promise<void> | void) {
    start(async () => {
      try {
        const data = new FormData();
        data.set("student_id", studentId);
        await build(data);
        const result = await action(data);
        if (result.ok) {
          toast.success(result.message);
          onDone();
        } else {
          setError(result.message ?? "Something went wrong. Please try again.");
        }
      } catch {
        setError("The photo was not saved. Check your internet and try again.");
      }
    });
  }

  const side = picture ? visibleSide(picture, zoom) : 1;
  const scale = FRAME / side; // screen px per picture px
  const move = (dx: number, dy: number, from: Point = centre) =>
    picture && setCentre(clampCentre({ x: from.x - dx / scale, y: from.y - dy / scale }, picture, zoom));
  const zoomTo = (value: number) => {
    if (!picture) return;
    setZoom(value);
    setCentre((c) => clampCentre(c, picture, value));
  };

  return (
    <div className="grid justify-items-center gap-4">
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        aria-label="Photo file"
        className="hidden"
        onChange={(e) => {
          void onFile(e.target.files?.[0]);
          e.target.value = ""; // so the same file can be chosen again
        }}
      />

      {picture ? (
        <>
          <div
            role="group"
            tabIndex={0}
            aria-label="Photo position. Drag, or use the arrow keys, to move the photo."
            className="relative size-60 cursor-grab touch-none overflow-hidden rounded-full bg-muted ring-4 ring-primary outline-none select-none focus-visible:ring-ring active:cursor-grabbing"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX, y: e.clientY, from: centre };
            }}
            onPointerMove={(e) => drag.current && move(e.clientX - drag.current.x, e.clientY - drag.current.y, drag.current.from)}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            onKeyDown={(e) => {
              const step = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[e.key];
              if (!step) return;
              e.preventDefault();
              move(step[0]!, step[1]!);
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- a file on this device, placed by hand */}
            <img
              src={picture.url}
              alt=""
              draggable={false}
              className="absolute top-0 left-0 max-w-none origin-top-left"
              style={{
                width: picture.width * scale,
                height: picture.height * scale,
                transform: `translate(${FRAME / 2 - centre.x * scale}px, ${FRAME / 2 - centre.y * scale}px)`,
              }}
            />
          </div>
          <p className="text-center text-base text-muted-foreground">Drag the photo so the face is in the middle.</p>
          <div className="flex w-full max-w-xs items-center gap-3 text-muted-foreground">
            <ZoomOutIcon className="size-5 shrink-0" />
            <input
              type="range"
              min={1}
              max={MAX_ZOOM}
              step={0.05}
              value={zoom}
              aria-label="Zoom"
              onChange={(e) => zoomTo(Number(e.target.value))}
              className="h-11 w-full cursor-pointer accent-primary"
            />
            <ZoomInIcon className="size-5 shrink-0" />
          </div>
        </>
      ) : (
        <StudentAvatar name={name} photo={photo} className="size-48 text-5xl" />
      )}

      {error ? (
        <p role="alert" className="w-full rounded-lg bg-destructive/10 p-3 text-center text-base font-medium text-destructive">
          {error}
        </p>
      ) : null}

      {picture ? (
        <div className="grid w-full gap-2 sm:grid-cols-2">
          <Button
            type="button"
            disabled={pending}
            className="sm:order-2"
            onClick={() => send(saveStudentPhoto, async (data) => data.set("photo", await cut(picture, centre, zoom), "photo.jpg"))}
          >
            {pending ? <Loader2Icon className="animate-spin" /> : null}
            {pending ? "Saving…" : "Save photo"}
          </Button>
          <Button type="button" variant="outline" disabled={pending} onClick={choose}>
            Choose another
          </Button>
        </div>
      ) : removing ? (
        <div className="grid w-full gap-2">
          <p className="text-center text-base font-semibold">Remove this photo?</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button type="button" variant="outline" disabled={pending} onClick={() => setRemoving(false)}>
              Keep photo
            </Button>
            <Button type="button" variant="destructive" disabled={pending} onClick={() => send(removeStudentPhoto, () => {})}>
              {pending ? <Loader2Icon className="animate-spin" /> : null}
              {pending ? "Removing…" : "Yes, remove"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid w-full gap-2">
          <Button type="button" onClick={choose}>
            <ImageIcon /> {photo ? "Choose a new photo" : "Choose a photo"}
          </Button>
          {photo ? (
            <Button type="button" variant="ghost" className="text-destructive" onClick={() => setRemoving(true)}>
              <Trash2Icon /> Remove photo
            </Button>
          ) : null}
        </div>
      )}
    </div>
  );
}
