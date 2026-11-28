---
title: "简谐振动的合成"
course: "大学物理2"
lesson_no: 2
week: "第一周"
chapter: "第九章；9.3"
slide_count: 10
generated_at: "2026-09-19T14:09:59.266Z"
objectives:
  - "求同方向同频振动的合成"
  - "判断加强与减弱条件"
  - "识别互相垂直振动的轨迹"
---

<!-- slide: 1; type: cover -->

# 简谐振动的合成

### 大学物理2 · 第02课

*第一周 · 第九章；9.3*

- 大学物理2 · 第2次课

- 第九章 9.3

- 同频合成与振动轨迹

<!-- speaker: 用两列同频信号叠加的演示引入。 -->

---

<!-- slide: 2; type: content -->

## 学习目标与先行题

- 用相量法求合振幅和初相位

- 判断同相、反相时的合成结果

- 先行题：两个振幅相加一定更强吗？

<!-- speaker: 先保留分歧，待相位差公式给出后回答。 -->

---

<!-- slide: 3; type: content -->

## 同方向同频振动的合成

- 两个分振动具有相同角频率

- 合振动仍是同频简谐振动

- 合振幅由振幅和相位差共同决定

$$
x=x_1+x_2=A\cos(\omega t+\varphi)
$$

<!-- speaker: 说明线性叠加只对位移直接相加。 -->

---

<!-- slide: 4; type: content -->

## 相位差决定加强或减弱

- 相位差为 2kπ 时振幅最大

- 相位差为 (2k+1)π 时振幅最小

- 等振幅反相时合振幅为零

$$
A^2=A_1^2+A_2^2+2A_1A_2\cos(\varphi_2-\varphi_1)
$$

<!-- speaker: 把公式与相量首尾相接图对应。 -->

---

<!-- slide: 5; type: content -->

## 互相垂直振动的合成

- 同频合成轨迹通常为椭圆

- 相位差为 0 或 π 时轨迹为直线

- 等振幅且相差 π/2 时轨迹为圆

$$
x=A_x\cos\omega t,\quad y=A_y\cos(\omega t+\delta)
$$

<!-- speaker: 指出轨迹形状还取决于振幅比。 -->

---

<!-- slide: 6; type: content -->

## 相量法的计算步骤

- 把每个振动写成复平面相量

- 分别相加横、纵分量

- 由合相量求振幅和初相位

$$
A\cos\varphi=\sum A_i\cos\varphi_i,\quad A\sin\varphi=\sum A_i\sin\varphi_i
$$

<!-- speaker: 用 atan2 思想说明象限，避免只按反正切主值。 -->

---

<!-- slide: 7; type: example -->

## 例题：两个同频振动的合成

- x₁=3cos(10t) cm

- x₂=4cos(10t+π/2) cm

- 求合振动方程

<!-- speaker: 引导学生画出长度为3和4的垂直相量。 -->

---

<!-- slide: 8; type: example -->

## 例题解答

- 横向相量分量为3，纵向分量为4

- 合相量位于第一象限

$$
A=\sqrt{3^2+4^2}=5\ \mathrm{cm},\quad \varphi=\arctan\frac43;\quad x=5\cos\left(10t+\arctan\frac43\right)\ \mathrm{cm}
$$

### 参考答案
> 合振幅5 cm，初相位 arctan(4/3)，角频率10 rad/s。

<!-- speaker: 用 t=0 的位移与速度符号复核初相位。 -->

---

<!-- slide: 9; type: check -->

## 易错点与随堂检测

- 易错：直接令 A=A₁+A₂

- 易错：忽略两振动频率必须相同

- 检测：等振幅、同频、反相的合振幅是多少？

- A.0  B.A  C.√2A  D.2A

### 参考答案
> A。相位差为π，两相量方向相反且等长。

<!-- speaker: 补问振幅不等时，最小合振幅是多少。 -->

---

<!-- slide: 10; type: summary -->

## 小结与作业

- 同频同向合成仍为简谐振动

- 相位差控制合振幅

- 作业：推导等振幅垂直振动在 δ=π/2 时的轨迹方程

<!-- speaker: 作业要求消去时间变量并标注运动方向。 -->
