---
title: "简谐振动的规律与描述"
course: "大学物理2"
lesson_no: 1
week: "第一周"
chapter: "第九章；9.1；9.2"
slide_count: 10
generated_at: "2026-09-19T13:59:28.843Z"
objectives:
  - "识别简谐振动的动力学条件"
  - "理解振幅、角频率和初相位"
  - "由初始条件建立振动方程"
---

<!-- slide: 1; type: cover -->

# 简谐振动的规律与描述

### 大学物理2 · 第01课

*第一周 · 第九章；9.1；9.2*

- 大学物理2 · 第1次课

- 第九章 9.1—9.2

- 2学时

<!-- speaker: 从弹簧振子和小角度单摆引入周期运动。 -->

---

<!-- slide: 2; type: content -->

## 学习目标与先行题

- 判断回复力能否产生简谐振动

- 读懂振幅、周期、相位的物理意义

- 先行题：为何平衡位置速度最大？

<!-- speaker: 让学生先用能量观点回答先行题。 -->

---

<!-- slide: 3; type: content -->

## 简谐振动的动力学条件

- 位移从稳定平衡位置量起

- 回复力始终指向平衡位置

- 线性回复力对应简谐振动

$$
F=-kx,\quad \ddot x+\omega^2x=0,\quad \omega=\sqrt{k/m}
$$

<!-- speaker: 强调负号表示力与位移方向相反。 -->

---

<!-- slide: 4; type: content -->

## 振动方程中的三个参数

- 振幅 A 决定最大位移

- 角频率 ω 由系统性质决定

- 初相位 φ 描述计时起点的状态

$$
x=A\cos(\omega t+\varphi),\quad T=\frac{2\pi}{\omega},\quad f=\frac1T
$$

<!-- speaker: 用同一振动在不同计时起点的图像说明初相位。 -->

---

<!-- slide: 5; type: content -->

## 速度与加速度

- 速度比位移超前四分之一周期

- 加速度与位移反相

- 平衡位置速率最大，端点加速度最大

$$
v=-A\omega\sin(\omega t+\varphi),\quad a=-\omega^2x
$$

<!-- speaker: 结合 x-t、v-t、a-t 三条曲线辨认相位关系。 -->

---

<!-- slide: 6; type: content -->

## 由初始条件确定振动方程

- 先由系统参数求 ω

- 再用 x₀、v₀求 A 和 φ

- 反正切结果须结合象限判断

$$
A=\sqrt{x_0^2+\left(\frac{v_0}{\omega}\right)^2},\quad \cos\varphi=\frac{x_0}{A},\quad \sin\varphi=-\frac{v_0}{A\omega}
$$

<!-- speaker: 建议同时使用正弦和余弦判断初相位象限。 -->

---

<!-- slide: 7; type: example -->

## 例题：弹簧振子的运动方程

- m=0.50 kg，k=200 N/m

- t=0 时 x=3.0 cm，速度为零

- 求 ω、T、运动方程和最大速率

<!-- speaker: 请学生先判断初始位置是否为正向端点。 -->

---

<!-- slide: 8; type: example -->

## 例题解答

- 初态位于正向端点，所以 A=0.030 m、φ=0

- 最大速率出现在平衡位置

$$
\omega=20\ \mathrm{rad/s},\quad T=0.314\ \mathrm{s};\quad x=0.030\cos20t\ \mathrm{m};\quad v_{\max}=0.60\ \mathrm{m/s}
$$

### 参考答案
> ω=20 rad/s，T=0.314 s，x=0.030cos20t m，vmax=0.60 m/s。

<!-- speaker: 代回 t=0 检查位移和速度。 -->

---

<!-- slide: 9; type: check -->

## 易错点与随堂检测

- 易错：把路程当成位移

- 易错：只用 tanφ 判断象限

- 检测：振子经过平衡位置时哪一量为零？

- A.速度  B.加速度  C.动能  D.速率

### 参考答案
> B。平衡位置 x=0，因此 a=-ω²x=0。

<!-- speaker: 追问此时回复力、势能和速率各有什么特点。 -->

---

<!-- slide: 10; type: summary -->

## 小结与作业

- 简谐振动满足 a=-ω²x

- A 描述范围，ω描述快慢，φ描述初态

- 作业：m=0.20 kg、k=80 N/m，给定 x₀=0、v₀=0.40 m/s，建立运动方程

<!-- speaker: 作业要求写出初相位判断过程。 -->
