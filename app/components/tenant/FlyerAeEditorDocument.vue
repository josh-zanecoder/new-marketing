<script setup lang="ts">
import type { FlyerAeField } from "~~/shared/constants/flyerAePlacement";
import type {
  FlyerAePlacement,
  FlyerAeValues,
} from "~~/shared/types/flyerAePlacement";
import type { FlyerAePageRect } from "~~/shared/utils/resolveFlyerAePagePoint";
import type { FlyerPdfPageSnapshot } from "~/utils/renderFlyerPdfPages";

const props = defineProps<{
  pages: ReadonlyArray<FlyerPdfPageSnapshot>;
  placementsForPage: (index: number) => FlyerAePlacement[];
  selectedField: FlyerAeField | null;
  values: FlyerAeValues;
  alt: string;
  registerPage: (el: Element | null, index: number) => void;
  getPageRects: () => FlyerAePageRect[];
  disabled?: boolean;
}>();

const emit = defineEmits<{
  drop: [event: DragEvent, pageIndex: number];
  select: [field: FlyerAeField | null];
  remove: [field: FlyerAeField];
  patch: [field: FlyerAeField, patch: Partial<Omit<FlyerAePlacement, "field">>];
}>();

const { snapMove, guidesForPage } = useFlyerAeAlignment({
  pages: () => props.pages,
  placementsForPage: (index) => props.placementsForPage(index),
  selectedField: () => props.selectedField,
  getPageRects: () => props.getPageRects(),
});

const { startMove, startResize } = useFlyerAeDrag({
  getPageRects: () => props.getPageRects(),
  onPatch: (field, patch) => emit("patch", field, patch),
  onSelect: (field) => emit("select", field),
  snapMove,
});
</script>

<template>
  <div class="space-y-4" @pointerdown.self="emit('select', null)">
    <div
      v-for="(snapshot, index) in pages"
      :key="index"
      :ref="(el) => registerPage(el as Element | null, index)"
      class="relative mx-auto w-full max-w-3xl select-none rounded-md bg-white shadow-sm ring-1 ring-slate-200/80 [container-type:inline-size]"
      @dragover.prevent
      @drop="!disabled && emit('drop', $event, index)"
    >
      <img
        :src="snapshot.dataUrl"
        :alt="`${alt} — page ${index + 1}`"
        class="block w-full rounded-md"
        draggable="false"
        @pointerdown="emit('select', null)"
      />
      <span
        v-if="pages.length > 1"
        class="pointer-events-none absolute bottom-2 right-2 rounded bg-slate-900/60 px-1.5 py-0.5 text-[10px] font-semibold text-white"
      >
        Page {{ index + 1 }}
      </span>
      <TenantFlyerAeAlignmentGuides :guides="guidesForPage(index)" />
      <TenantFlyerAeFieldBox
        v-for="placement in placementsForPage(index)"
        :key="placement.field"
        :placement="placement"
        :page-width-pt="snapshot.widthPt"
        :selected="selectedField === placement.field"
        :value="values[placement.field]"
        @move-start="!disabled && startMove($event, placement)"
        @resize-start="!disabled && startResize($event, placement)"
        @remove="!disabled && emit('remove', placement.field)"
      />
    </div>
  </div>
</template>
