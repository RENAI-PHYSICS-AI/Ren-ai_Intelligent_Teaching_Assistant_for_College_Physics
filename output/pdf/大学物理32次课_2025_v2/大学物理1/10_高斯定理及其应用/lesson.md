---
title: "高斯定理及其应用"
course: "大学物理1"
lesson_no: 10
week: "第十六周"
chapter: "6.2 高斯定理"
slide_count: 10
generated_at: "2026-09-19T14:09:59.266Z"
objectives:
  - "计算电通量"
  - "理解高斯面与包围电荷"
  - "用对称性求典型带电体的电场"
---

<!-- slide: 1; type: cover -->

# 大学物理1｜第10次课

### 大学物理1 · 第10课

*第十六周 · 6.2 高斯定理*

- 高斯定理及其应用

- 第十六周·2学时

<!-- speaker: 从“能否不积分电荷元”引入。 -->

---

<!-- slide: 2; type: content -->

## 目标与先行题

- 会判断面元外法线和通量正负

- 会选匹配对称性的高斯面

- 先行题：闭合面外电荷影响净通量吗？

<!-- speaker: 区分场强贡献与净通量贡献。 -->

---

<!-- slide: 3; type: content -->

## 电通量

- 通量衡量电场穿过曲面的程度

- 闭合曲面面元方向取外法线

- 场线穿出为正，穿入为负

$$
\Phi_E=\int_S\vec E\cdot d\vec S;\quad \Phi_E^{\mathrm{closed}}=\oint_S\vec E\cdot d\vec S
$$

<!-- speaker: 通量是标量，可正可负。 -->

---

<!-- slide: 4; type: content -->

## 高斯定理

- 闭合面总通量只由面内净电荷决定

- 面外电荷虽影响各点场强，但净通量贡献为零

- 定理对任意闭合面成立

$$
\oint_S\vec E\cdot d\vec S=\frac{Q_{\mathrm{in}}}{\varepsilon_0}
$$

<!-- speaker: Q_in取代数和。 -->

---

<!-- slide: 5; type: content -->

## 何时能直接求场强

- 场源具有球、柱或平面对称性

- 选面使E大小恒定或点积为零

- 无足够对称性时，定理仍真但难直接求E

<!-- speaker: 高斯面是数学辅助面，不是实体表面。 -->

---

<!-- slide: 6; type: content -->

## 高斯法四步

- 由对称性判断场强方向和等值面

- 选择闭合高斯面

- 用外法线方向的有符号场强分量计算通量

$$
E_n\,S_{\mathrm{effective}}=\frac{Q_{\mathrm{in}}}{\varepsilon_0}
$$

<!-- speaker: En可正可负；最后检查场在边界处的行为。 -->

---

<!-- slide: 7; type: example -->

## 例题｜均匀带电实心球

- 半径R的实心球均匀带电，体电荷密度为ρ

- 分别求r&lt;R与r&gt;R处的场强

- 以球心为中心选球形高斯面

<!-- speaker: 方向由球对称性确定。 -->

---

<!-- slide: 8; type: example -->

## 例题解答

- 球内包围电荷为ρ·4πr³/3

- 球外包围全部电荷ρ·4πR³/3

- ρ的符号自动给出径向方向

$$
\vec E(r)=\begin{cases}\dfrac{\rho r}{3\varepsilon_0}\,\hat r,&0\le r\le R\\[4pt]\dfrac{\rho R^3}{3\varepsilon_0r^2}\,\hat r,&r\ge R\end{cases}
$$

### 参考答案
> 球内场随r线性变化，球外按1/r²变化，r=R处两式相同。

<!-- speaker: 在r=R代入内外式交叉核验；ρ<0时场指向球心。 -->

---

<!-- slide: 9; type: check -->

## 易错点与随堂检测

- 易错：把场源总电荷都当成高斯面内净电荷

- 闭合面内无净电荷，面上场强一定为零吗？

- 点电荷移出高斯面后，净通量怎样变？

### 参考答案
> 场强不一定为零；净通量由q/ε₀突变为零。

<!-- speaker: 强调零通量不等于处处零场。 -->

---

<!-- slide: 10; type: summary -->

## 小结与作业

- 高斯定理联系通量与包围净电荷

- 求E的关键是对称性和高斯面

- 作业：求无限长均匀带电直线的电场

<!-- speaker: 作业需说明为何侧面E恒定、端面通量为零。 -->
