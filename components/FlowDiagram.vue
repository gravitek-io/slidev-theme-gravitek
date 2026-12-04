<script setup lang="ts">
/**
 * FlowDiagram - Animated architecture diagram in the Gravitek style.
 *
 * A thin Slidev wrapper around the framework-free engine (engine/): the engine
 * renders and animates, this component only maps props and pauses the
 * animation while its slide is not on screen. See engine/types.ts for the
 * data model and diagrams/enterprise-brain.ts for an example.
 *
 * Props:
 * - data: DiagramData - zones, nodes, edges and scenarios
 * - step: number - Scenario index, usually `$clicks`; omit it to autoplay
 * - interval: number - Autoplay delay in ms (default 6000)
 * - caption: boolean - Show the scenario title and text under the diagram (default true)
 * - maxHeight: number - Maximum diagram height in slide pixels (default 360), so the
 *   diagram, a slide title and the caption fit on one slide
 */
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useIsSlideActive } from "@slidev/client";
import { mountFlow, type DiagramData, type FlowController } from "../engine/index.js";

const props = withDefaults(
  defineProps<{
    data: DiagramData;
    step?: number;
    interval?: number;
    caption?: boolean;
    maxHeight?: number;
  }>(),
  { interval: 6000, caption: true, maxHeight: 360 },
);

const root = ref<HTMLElement>();
const isActive = useIsSlideActive();
let flow: FlowController | undefined;

onMounted(() => {
  flow = mountFlow(root.value!, props.data, {
    step: props.step,
    interval: props.interval,
    caption: props.caption,
    maxHeight: props.maxHeight,
    isActive: () => isActive.value,
  });
});

watch(() => props.step, (step) => flow?.setStep(step));
watch(() => props.data, (data) => flow?.setData(data));

onBeforeUnmount(() => flow?.destroy());
</script>

<template>
  <div ref="root" />
</template>
